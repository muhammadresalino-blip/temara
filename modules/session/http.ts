import { NextResponse } from "next/server";
import { isDemoMode, isRuleBasedMode } from "@/ai/provider-config";
import {
  cleanupExpiredSessions,
  createSession,
  deleteSession,
  getConsultationContext,
  validateSession,
} from "@/lib/session";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";
import {
  getClientIp,
  getSessionId,
  jsonError,
  readJsonBody,
} from "@/lib/http";
import { clearSessionCookie, setSessionCookie } from "@/lib/session-cookie";
import { OPENING_MESSAGE } from "@/modules/consultation/types";

/**
 * HTTP handlers for the v1 session endpoints.
 *
 * The credential travels only in the HttpOnly cookie, never in the response
 * body or a URL (Security.md §3). Both `/api/v1/sessions` and
 * `/api/v1/sessions/current` are thin route wrappers around these functions.
 */

/** POST /api/v1/sessions — create an anonymous session after consent. */
export async function handleSessionCreate(request: Request) {
  const body = await readJsonBody(request);
  if (!body.ok) {
    return jsonError(request, body.code, body.message, body.status);
  }

  const payload = body.data as { privacyNoticeAccepted?: boolean } | undefined;

  if (payload?.privacyNoticeAccepted !== true) {
    return jsonError(
      request,
      "CONSENT_REQUIRED",
      "Pemberitahuan privasi harus disetujui sebelum memulai sesi",
      403
    );
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit(ip);
  if (rate.limited) {
    const retryAfter = Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000));
    return jsonError(
      request,
      "RATE_LIMITED",
      "Terlalu banyak permintaan. Coba lagi dalam beberapa menit.",
      429,
      { "retry-after": String(retryAfter) }
    );
  }

  // Opportunistic cleanup keeps the ephemeral store small.
  await cleanupExpiredSessions();

  const session = await createSession();

  const response = NextResponse.json({
    session: {
      status: "active",
      expiresAt: session.expiresAt,
    },
    demoMode: isDemoMode(),
    ruleBased: isRuleBasedMode(),
    consultationStage: "opening",
    // Server-owned opening copy; the client does not hardcode it.
    openingMessage: OPENING_MESSAGE,
  });

  // Absolute lifetime: the cookie must survive idle refreshes.
  setSessionCookie(
    response,
    session.sessionId,
    session.absoluteExpiresInSeconds
  );

  return response;
}

/**
 * GET /api/v1/sessions/current — validity check for the current cookie.
 * Query-string credentials are deliberately ignored.
 */
export async function handleSessionCurrent(request: Request) {
  const sessionId = getSessionId(request);
  const validated = await validateSession(sessionId);

  if (!validated.valid || !validated.sessionData) {
    return jsonError(
      request,
      "SESSION_EXPIRED",
      "Sesi telah berakhir atau tidak valid",
      410
    );
  }

  const context = await getConsultationContext(sessionId ?? "");

  return NextResponse.json({
    status: "active",
    demoMode: isDemoMode(),
    ruleBased: isRuleBasedMode(),
    consultationStage: context?.stage ?? "opening",
    expiresAt: new Date(validated.sessionData.absoluteExpiresAt).toISOString(),
    timeRemaining: validated.timeRemaining,
  });
}

/**
 * DELETE /api/v1/sessions/current — end the current session and clear the
 * cookie. The session is identified only by the cookie.
 */
export async function handleSessionDelete(request: Request) {
  const sessionId = getSessionId(request);

  if (sessionId) {
    await deleteSession(sessionId);
    await resetRateLimit(getClientIp(request), sessionId);
  }

  const response = NextResponse.json({ success: true });
  clearSessionCookie(response);
  return response;
}
