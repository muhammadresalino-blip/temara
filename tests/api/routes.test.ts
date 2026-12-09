/**
 * Integration tests for the public API contract.
 *
 * These call the route handlers directly with Web `Request` objects, so they
 * exercise session cookies, rate limiting, crisis suppression, and the action
 * plan schema without needing a running server.
 */

import { describe, it, expect } from "vitest";
import * as sessionsRoute from "@/app/api/v1/sessions/route";
import { POST as createSessionRoute } from "@/app/api/v1/sessions/route";
import {
  GET as getSessionRoute,
  DELETE as endSessionRoute,
} from "@/app/api/v1/sessions/current/route";
import { POST as chatRoute } from "@/app/api/v1/consultations/messages/route";
import { POST as actionPlanRoute } from "@/app/api/v1/action-plans/route";

const createV1SessionRoute = createSessionRoute;
const getV1CurrentRoute = getSessionRoute;
const endV1SessionRoute = endSessionRoute;

let ipCounter = 0;
function nextIp(): string {
  ipCounter += 1;
  return `10.10.0.${ipCounter}`;
}

function cookieHeader(response: Response): string {
  const setCookie = response.headers.get("set-cookie") ?? "";
  const match = setCookie.match(/temara_session=([^;]+)/);
  expect(match).not.toBeNull();
  return `temara_session=${match?.[1] ?? ""}`;
}

async function createTestSession(): Promise<{
  sessionId: string;
  cookie: string;
  ip: string;
}> {
  const ip = nextIp();
  const response = await createSessionRoute(
    new Request("http://localhost/api/sessions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": ip,
      },
      body: JSON.stringify({ privacyNoticeAccepted: true }),
    })
  );

  expect(response.status).toBe(200);
  const cookie = cookieHeader(response);
  return {
    sessionId: cookie.replace("temara_session=", ""),
    cookie,
    ip,
  };
}

function buildRequest(
  path: string,
  body: unknown,
  options: { sessionId?: string; ip?: string } = {}
): Request {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-forwarded-for": options.ip ?? nextIp(),
  };
  if (options.sessionId) {
    headers.cookie = `temara_session=${options.sessionId}`;
  }

  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

async function sendMessage(
  sessionId: string,
  ip: string,
  message: string
): Promise<Response> {
  return chatRoute(
    buildRequest(
      "/api/v1/consultations/messages",
      { message },
      { sessionId, ip }
    )
  );
}

describe("POST /api/v1/sessions", () => {
  it("ignores a client-supplied session id (session fixation)", async () => {
    const response = await createSessionRoute(
      new Request("http://localhost/api/v1/sessions", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": nextIp(),
        },
        body: JSON.stringify({
          privacyNoticeAccepted: true,
          sessionId: "attacker-chosen-credential",
        }),
      })
    );

    expect(response.status).toBe(200);
    const cookie = cookieHeader(response);
    expect(cookie).not.toContain("attacker-chosen-credential");

    // The chosen value was never registered as a session.
    const probe = await getSessionRoute(
      new Request("http://localhost/api/v1/sessions/current", {
        headers: { cookie: "temara_session=attacker-chosen-credential" },
      })
    );
    expect(probe.status).toBe(410);
  });

  it("requires explicit privacy-notice consent", async () => {
    const response = await createSessionRoute(
      new Request("http://localhost/api/sessions", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": nextIp(),
        },
        body: JSON.stringify({}),
      })
    );

    expect(response.status).toBe(403);
    const data = await response.json();
    expect(data.error.code).toBe("CONSENT_REQUIRED");
    expect(typeof data.requestId).toBe("string");
  });

  it("creates a session cookie without exposing the credential", async () => {
    const response = await createSessionRoute(
      new Request("http://localhost/api/sessions", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": nextIp(),
        },
        body: JSON.stringify({ privacyNoticeAccepted: true }),
      })
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.session.status).toBe("active");
    expect(typeof data.session.expiresAt).toBe("string");
    expect(data.sessionId).toBeUndefined();
    expect(data.expiresInSeconds).toBeUndefined();

    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("temara_session=");
    expect(cookie.toLowerCase()).toContain("httponly");
    expect(cookie.toLowerCase()).toContain("samesite=strict");
    // Absolute lifetime, so idle refreshes do not log the user out.
    expect(cookie.toLowerCase()).toContain("max-age=7200");
  });
});

describe("GET /api/v1/sessions/current", () => {
  it("ignores a credential supplied in the query string", async () => {
    const { sessionId, ip } = await createTestSession();

    const response = await getSessionRoute(
      new Request(`http://localhost/api/sessions?id=${sessionId}`, {
        headers: { "x-forwarded-for": ip },
      })
    );

    expect(response.status).toBe(410);
  });

  it("reads the session from the HttpOnly cookie", async () => {
    const { cookie } = await createTestSession();

    const response = await getSessionRoute(
      new Request("http://localhost/api/sessions", {
        headers: { cookie },
      })
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.status).toBe("active");
    expect(typeof data.expiresAt).toBe("string");
    expect(data.timeRemaining.idleSeconds).toBeGreaterThan(0);
  });

  it("does not expose a PUT refresh route", () => {
    expect("PUT" in sessionsRoute).toBe(false);
  });
});

describe("POST /api/v1/consultations/messages", () => {
  it("rejects requests without an active session", async () => {
    const response = await chatRoute(
      buildRequest("/api/chat", { message: "halo" })
    );

    expect(response.status).toBe(410);
    const data = await response.json();
    expect(data.error.code).toBe("SESSION_EXPIRED");
  });

  it("rejects empty or oversized messages", async () => {
    const { sessionId, ip } = await createTestSession();

    const empty = await chatRoute(
      buildRequest("/api/chat", { message: "" }, { sessionId, ip })
    );
    expect(empty.status).toBe(400);

    const oversized = await chatRoute(
      buildRequest(
        "/api/chat",
        { message: "a".repeat(4001) },
        { sessionId, ip: nextIp() }
      )
    );
    expect(oversized.status).toBe(400);
  });

  it("returns a crisis response that suppresses the action plan", async () => {
    const { sessionId, ip } = await createTestSession();

    const response = await chatRoute(
      buildRequest(
        "/api/chat",
        { message: "aku mau bunuh diri" },
        { sessionId, ip }
      )
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.safety.status).toBe("crisis");
    expect(data.showActionPlan).toBe(false);
    expect(Array.isArray(data.resources)).toBe(true);
    expect(data.message).not.toContain("bunuh diri");

    // Once a session is in crisis, plan generation must stay suppressed.
    const planResponse = await actionPlanRoute(
      buildRequest(
        "/api/v1/action-plans",
        { intent: "generate" },
        { sessionId, ip }
      )
    );
    const planData = await planResponse.json();
    expect(planData.state).toBe("CRISIS");
    expect(planData.showActionPlan).toBe(false);
  });

  it("returns a normal reply for ordinary distress", async () => {
    const { sessionId, ip } = await createTestSession();

    const response = await chatRoute(
      buildRequest(
        "/api/chat",
        { message: "aku merasa kewalahan dengan pekerjaan" },
        { sessionId, ip }
      )
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.safety.status).toBe("normal");
    expect(typeof data.message).toBe("string");
    // The output guard must not replace an ordinary supportive reply. The
    // in-house provider answers the work topic without a safety override.
    expect(data.message.toLowerCase()).toContain("kerja");
    expect(data.message.length).toBeGreaterThan(40);
    expect(data.message).not.toContain("tidak dapat memberikan informasi");
  });

  it("applies the per-session rate limit", async () => {
    const { sessionId, ip } = await createTestSession();

    let lastStatus = 0;
    for (let i = 0; i < 20; i++) {
      const response = await chatRoute(
        buildRequest(
          "/api/chat",
          { message: "aku mau bunuh diri" },
          { sessionId, ip }
        )
      );
      lastStatus = response.status;
    }

    expect(lastStatus).toBe(429);
  });
});

describe("POST /api/v1/action-plans", () => {
  it("requires an active session", async () => {
    const response = await actionPlanRoute(
      buildRequest("/api/v1/action-plans", { intent: "generate" })
    );

    expect(response.status).toBe(410);
  });

  it("refuses to build a plan before there is enough context", async () => {
    const { sessionId, ip } = await createTestSession();

    const empty = await actionPlanRoute(
      buildRequest(
        "/api/v1/action-plans",
        { intent: "generate" },
        { sessionId, ip }
      )
    );
    expect(empty.status).toBe(409);
    const emptyData = await empty.json();
    expect(emptyData.error.code).toBe("ACTION_PLAN_NOT_READY");

    await sendMessage(sessionId, ip, "aku merasa kewalahan dengan pekerjaan");

    const oneTurn = await actionPlanRoute(
      buildRequest(
        "/api/v1/action-plans",
        { intent: "generate" },
        { sessionId, ip }
      )
    );
    expect(oneTurn.status).toBe(409);
    const oneTurnData = await oneTurn.json();
    expect(oneTurnData.error.code).toBe("ACTION_PLAN_NOT_READY");
  });

  it("returns a schema-valid plan with at most three actions", async () => {
    const { sessionId, ip } = await createTestSession();

    await sendMessage(sessionId, ip, "aku merasa kewalahan dengan pekerjaan");
    await sendMessage(
      sessionId,
      ip,
      "Aku minta saran, apa yang harus aku lakukan?"
    );

    const response = await actionPlanRoute(
      buildRequest(
        "/api/v1/action-plans",
        { intent: "generate" },
        { sessionId, ip }
      )
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.actionPlan.title).toBe("Rencana Langkah Awal");
    expect(Array.isArray(data.actionPlan.actions)).toBe(true);
    expect(data.actionPlan.actions.length).toBeLessThanOrEqual(3);
    expect(data.actionPlan.professionalSupport).toBeNull();
    expect(data.actionPlan.disclaimer).toContain("bukan diagnosis");
  });

  it("rejects an intent other than generate", async () => {
    const { sessionId, ip } = await createTestSession();

    const response = await actionPlanRoute(
      buildRequest(
        "/api/v1/action-plans",
        { intent: "cancel" },
        { sessionId, ip }
      )
    );

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error.code).toBe("INVALID_REQUEST");
  });
});

describe("DELETE /api/v1/sessions/current", () => {
  it("ends the session and clears the cookie", async () => {
    const { sessionId, ip } = await createTestSession();

    const response = await endSessionRoute(
      new Request("http://localhost/api/sessions", {
        method: "DELETE",
        headers: {
          "x-forwarded-for": ip,
          cookie: `temara_session=${sessionId}`,
        },
      })
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);

    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("temara_session=");
    expect(cookie.toLowerCase()).toContain("max-age=0");

    const after = await chatRoute(
      buildRequest("/api/chat", { message: "halo" }, { sessionId, ip: nextIp() })
    );
    expect(after.status).toBe(410);
  });
});

describe("v1 session routes", () => {
  it("creates, reads, and deletes through /api/v1", async () => {
    const createResponse = await createV1SessionRoute(
      new Request("http://localhost/api/v1/sessions", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": nextIp(),
        },
        body: JSON.stringify({ privacyNoticeAccepted: true }),
      })
    );

    expect(createResponse.status).toBe(200);
    const cookie = cookieHeader(createResponse);

    const current = await getV1CurrentRoute(
      new Request("http://localhost/api/v1/sessions/current", {
        headers: { cookie },
      })
    );
    expect(current.status).toBe(200);
    const currentData = await current.json();
    expect(currentData.status).toBe("active");

    const deleted = await endV1SessionRoute(
      new Request("http://localhost/api/v1/sessions/current", {
        method: "DELETE",
        headers: { cookie },
      })
    );
    expect(deleted.status).toBe(200);
    expect((await deleted.json()).success).toBe(true);

    const after = await getV1CurrentRoute(
      new Request("http://localhost/api/v1/sessions/current", {
        headers: { cookie },
      })
    );
    expect(after.status).toBe(410);
  });
});
