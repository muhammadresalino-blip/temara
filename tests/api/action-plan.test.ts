import { describe, it, expect } from "vitest";
import { POST as createSessionRoute } from "@/app/api/v1/sessions/route";
import { POST as actionPlansRoute } from "@/app/api/v1/action-plans/route";
import { POST as legacyActionPlanRoute } from "@/app/api/action-plan/route";
import { POST as messagesRoute } from "@/app/api/v1/consultations/messages/route";

let ipCounter = 0;
function nextIp(): string {
  ipCounter += 1;
  return `10.30.0.${ipCounter}`;
}

function cookieHeader(response: Response): string {
  const setCookie = response.headers.get("set-cookie") ?? "";
  const match = setCookie.match(/temara_session=([^;]+)/);
  expect(match).not.toBeNull();
  return `temara_session=${match?.[1] ?? ""}`;
}

async function createTestSession(): Promise<{ cookie: string; ip: string }> {
  const ip = nextIp();
  const response = await createSessionRoute(
    new Request("http://localhost/api/v1/sessions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": ip,
      },
      body: JSON.stringify({ privacyNoticeAccepted: true }),
    })
  );

  expect(response.status).toBe(200);
  return { cookie: cookieHeader(response), ip };
}

function post(
  path: string,
  body: unknown,
  options: { cookie?: string; ip: string }
): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": options.ip,
      ...(options.cookie ? { cookie: options.cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/v1/action-plans", () => {
  it("requires an active cookie session", async () => {
    const response = await actionPlansRoute(
      post("/api/v1/action-plans", { intent: "generate" }, { ip: nextIp() })
    );

    expect(response.status).toBe(410);
    const data = await response.json();
    expect(data.error.code).toBe("SESSION_EXPIRED");
  });

  it("rejects an invalid intent", async () => {
    const { cookie, ip } = await createTestSession();

    const response = await actionPlansRoute(
      post("/api/v1/action-plans", { intent: "skip" }, { cookie, ip })
    );

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error.code).toBe("INVALID_REQUEST");
  });

  it("returns the API.md shape with at most three actions", async () => {
    const { cookie, ip } = await createTestSession();

    await messagesRoute(
      post(
        "/api/v1/consultations/messages",
        { message: "aku susah tidur, cemas, dan kewalahan dengan kerja" },
        { cookie, ip }
      )
    );

    const response = await actionPlansRoute(
      post("/api/v1/action-plans", { intent: "generate" }, { cookie, ip })
    );
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.actionPlan.title).toBe("Rencana Langkah Awal");
    expect(typeof data.actionPlan.summary).toBe("string");
    expect(Array.isArray(data.actionPlan.possibleFactors)).toBe(true);
    expect(Array.isArray(data.actionPlan.strengths)).toBe(true);
    expect(Array.isArray(data.actionPlan.actions)).toBe(true);
    expect(data.actionPlan.actions.length).toBeLessThanOrEqual(3);
    expect(data.actionPlan.actions[0]).toEqual(
      expect.objectContaining({
        title: expect.any(String),
        description: expect.any(String),
      })
    );
    expect(Array.isArray(data.actionPlan.selfCare)).toBe(true);
    expect(Array.isArray(data.actionPlan.reflectionQuestions)).toBe(true);
    expect(data.actionPlan.professionalSupport).toBeNull();
    expect(data.actionPlan.disclaimer).toContain("bukan diagnosis");
    expect(data.plan).toBeUndefined();
  });

  it("suppresses the plan for the rest of a crisis session", async () => {
    const { cookie, ip } = await createTestSession();

    await messagesRoute(
      post(
        "/api/v1/consultations/messages",
        { message: "aku mau bunuh diri" },
        { cookie, ip }
      )
    );

    const response = await actionPlansRoute(
      post("/api/v1/action-plans", { intent: "generate" }, { cookie, ip })
    );
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.state).toBe("CRISIS");
    expect(data.showActionPlan).toBe(false);
    expect(data.actionPlan).toBeUndefined();
  });

  it("applies the per-session rate limit", async () => {
    const { cookie, ip } = await createTestSession();

    let lastStatus = 0;
    for (let index = 0; index < 20; index++) {
      const response = await actionPlansRoute(
        post("/api/v1/action-plans", { intent: "generate" }, { cookie, ip })
      );
      lastStatus = response.status;
    }

    expect(lastStatus).toBe(429);
  });
});

describe("legacy /api/action-plan adapter", () => {
  it("keeps the old response shape while using the new plan", async () => {
    const { cookie, ip } = await createTestSession();

    const response = await legacyActionPlanRoute(
      post("/api/action-plan", { generate: true }, { cookie, ip })
    );
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.state).toBe("READY");
    expect(data.plan.title).toBe("Rencana Langkah Awal");
    expect(data.plan.actions.length).toBeLessThanOrEqual(3);
  });

  it("still supports cancelling generation", async () => {
    const { cookie, ip } = await createTestSession();

    const response = await legacyActionPlanRoute(
      post("/api/action-plan", { generate: false }, { cookie, ip })
    );
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.state).toBe("CANCELLED");
  });
});
