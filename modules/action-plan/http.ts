import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp, getSessionId, jsonError, readJsonBody } from "@/lib/http";
import {
  getConsultationContext,
  getMessages,
  isCrisis,
  refreshSession,
  validateSession,
} from "@/lib/session";
import { buildCrisisReply } from "@/lib/safety";
import {
  actionPlanRequestSchema,
  actionPlanSchema,
} from "@/schemas/action-plan.schema";
import { buildActionPlan } from "./builder";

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
 * Shared handler for `POST /api/v1/action-plans`.
 *
 * The plan is derived only from the active session's ephemeral conversation;
 * the browser never supplies the summary. Crisis state always wins and the
 * ordinary plan is suppressed. Nothing is persisted on the server.
 */
export async function handleActionPlanRequest(
  request: Request
): Promise<Response> {
  const sessionId = getSessionId(request);
  const validated = await validateSession(sessionId);
  if (!validated.valid || !sessionId) {
    return sessionError(request);
  }

  const rate = await checkRateLimit(getClientIp(request), sessionId);
  if (rate.limited) {
    return rateLimitError(request, rate.resetAt);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return jsonError(request, body.code, body.message, body.status);
  }

  const parsed = actionPlanRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(
      request,
      "INVALID_REQUEST",
      'Intent harus bernilai "generate".',
      400
    );
  }

  await refreshSession(sessionId);

  // Crisis overrides the ordinary plan for the rest of the session.
  if (await isCrisis(sessionId)) {
    return NextResponse.json(buildCrisisReply(), { headers: NO_STORE });
  }

  // A plan is only meaningful after enough context and once the guided flow
  // has reached a recommendation. The browser cannot bypass this gate because
  // the decision uses server-owned session state (spec §5.6, §28).
  const context = await getConsultationContext(sessionId);

  if ((context?.safetyStatus ?? "normal") !== "normal") {
    return jsonError(
      request,
      "SAFETY_FLOW_ACTIVE",
      "Kita sedang memastikan keamananmu dulu. Jawab pertanyaan keselamatan di percakapan sebelum membuat ringkasan.",
      409
    );
  }

  const userTurnCount = context?.userTurnCount ?? 0;
  const stage = context?.stage ?? "opening";
  const stageReady = stage === "recommendation" || stage === "action_plan";

  if (userTurnCount < 2 || !stageReady) {
    return jsonError(
      request,
      "ACTION_PLAN_NOT_READY",
      "Kita perlu mengenal ceritamu sedikit lebih dulu. Ceritakan lagi, lalu minta ringkasan saat sudah ada beberapa hal yang bisa dirangkum.",
      409
    );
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

  return NextResponse.json({ actionPlan: plan }, { headers: NO_STORE });
}
