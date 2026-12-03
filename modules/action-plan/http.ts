import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp, getSessionId, jsonError, readJsonBody } from "@/lib/http";
import {
  getMessages,
  isCrisis,
  refreshSession,
  validateSession,
} from "@/lib/session";
import { buildCrisisReply } from "@/lib/safety";
import {
  actionPlanRequestSchema,
  legacyActionPlanRequestSchema,
  actionPlanSchema,
} from "@/schemas/action-plan.schema";
import { buildActionPlan } from "./builder";

export type ActionPlanRequestMode = "v1" | "legacy";

const NO_STORE = { "cache-control": "no-store" };

function sessionError(request: Request): Response {
  return jsonError(
    request,
    "SESSION_EXPIRED",
    "Sesi telah berakhir. Silakan mulai sesi baru.",
    410
  );
}

function rateLimitError(request: Request, resetAt: number): Response {
  const retryAfter = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
  return jsonError(
    request,
    "RATE_LIMITED",
    "Terlalu banyak permintaan, coba lagi dalam beberapa menit.",
    429,
    { "retry-after": String(retryAfter) }
  );
}

/**
 * Shared handler for `POST /api/v1/action-plans` and the legacy
 * `POST /api/action-plan` alias.
 *
 * The plan is derived only from the active session's ephemeral conversation;
 * the browser never supplies the summary. Crisis state always wins and the
 * ordinary plan is suppressed. Nothing is persisted on the server.
 */
export async function handleActionPlanRequest(
  request: Request,
  mode: ActionPlanRequestMode
): Promise<Response> {
  const sessionId = getSessionId(request);
  const validated = await validateSession(sessionId);
  if (!validated.valid || !sessionId) {
    return sessionError(request);
  }

  const rate = checkRateLimit(getClientIp(request), sessionId);
  if (rate.limited) {
    return rateLimitError(request, rate.resetAt);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return jsonError(request, body.code, body.message, body.status);
  }

  if (mode === "v1") {
    const parsed = actionPlanRequestSchema.safeParse(body.data);
    if (!parsed.success) {
      return jsonError(
        request,
        "INVALID_REQUEST",
        'Intent harus bernilai "generate".',
        400
      );
    }
  } else {
    const parsed = legacyActionPlanRequestSchema.safeParse(body.data);
    if (!parsed.success) {
      return jsonError(
        request,
        "INVALID_REQUEST",
        "Permintaan action plan tidak valid.",
        400
      );
    }

    if (parsed.data?.generate === false) {
      return NextResponse.json(
        {
          state: "CANCELLED",
          message:
            "Action plan tidak dibuat. Kamu bisa melanjutkan percakapan kapan saja.",
        },
        { headers: NO_STORE }
      );
    }
  }

  await refreshSession(sessionId);

  // Crisis overrides the ordinary plan for the rest of the session.
  if (await isCrisis(sessionId)) {
    return NextResponse.json(buildCrisisReply(), { headers: NO_STORE });
  }

  const candidate = buildActionPlan(await getMessages(sessionId));
  const parsedPlan = actionPlanSchema.safeParse(candidate);
  if (!parsedPlan.success) {
    return jsonError(
      request,
      "OUTPUT_INVALID",
      "Action plan tidak dapat dibuat saat ini. Kamu tetap bisa mengakses edukasi.",
      503
    );
  }

  const plan = {
    ...parsedPlan.data,
    actions: parsedPlan.data.actions.slice(0, 3),
  };

  if (mode === "v1") {
    return NextResponse.json({ actionPlan: plan }, { headers: NO_STORE });
  }

  return NextResponse.json({ state: "READY", plan }, { headers: NO_STORE });
}
