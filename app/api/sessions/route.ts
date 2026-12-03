import { NextResponse } from "next/server";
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
 * Session routes. The credential travels only in the HttpOnly cookie, never in
 * the response body or a URL (Security.md §3).
 *
 * Legacy paths (`/api/sessions`) and v1 paths (`/api/v1/sessions`) share these
 * handlers until the frontend migration is complete (D6).
 */

/** POST /api/sessions — create an anonymous session after consent. */
export async function POST(request: Request) {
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
  const rate = checkRateLimit(ip);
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
 * GET /api/sessions — lightweight validity check for the current cookie.
 * Query-string credentials are deliberately ignored.
 */
export async function GET(request: Request) {
  const validated = await validateSession(getSessionId(request));

  if (!validated.valid || !validated.sessionData) {
    return jsonError(
      request,
      "SESSION_EXPIRED",
      "Sesi telah berakhir atau tidak valid",
      410
    );
  }

  const context = await getConsultationContext(
    getSessionId(request) ?? ""
  );

  return NextResponse.json({
    status: "active",
    consultationStage: context?.stage ?? "opening",
    expiresAt: new Date(validated.sessionData.absoluteExpiresAt).toISOString(),
    timeRemaining: validated.timeRemaining,
  });
}

/**
 * DELETE /api/sessions — end the current session and clear the cookie.
 * The session is identified only by the cookie.
 */
export async function DELETE(request: Request) {
  const sessionId = getSessionId(request);

  if (sessionId) {
    await deleteSession(sessionId);
    resetRateLimit(getClientIp(request), sessionId);
  }

  const response = NextResponse.json({ success: true });
  clearSessionCookie(response);
  return response;
}
