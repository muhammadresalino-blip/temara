import { NextResponse } from "next/server";
import {
  createSession,
  validateSession,
  refreshSession,
  deleteSession,
  cleanupExpiredSessions,
} from "@/lib/session";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";
import {
  getClientIp,
  getSessionId,
  jsonError,
  readJsonBody,
} from "@/lib/http";
import { getConfig } from "@/infrastructure/config/env";

/**
 * POST /api/sessions
 *
 * Creates a temporary session after the privacy notice is accepted.
 * Per API.md:
 *   request  { "privacyNoticeAccepted": true }
 *   response { sessionId, expiresInSeconds: 1800, absoluteExpiresInSeconds: 7200 }
 * The token is also set as a Secure, HttpOnly, SameSite cookie.
 */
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
  cleanupExpiredSessions();

  const session = createSession();

  const response = NextResponse.json({
    sessionId: session.sessionId,
    expiresInSeconds: session.expiresInSeconds,
    absoluteExpiresInSeconds: session.absoluteExpiresInSeconds,
  });

  response.cookies.set("temara_session", session.sessionId, {
    httpOnly: true,
    secure: getConfig().isProduction,
    sameSite: "strict",
    path: "/",
    maxAge: session.expiresInSeconds,
  });

  return response;
}

/**
 * GET /api/sessions
 * Lightweight validity check. Returns only TTL metadata, never chat content.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("id") ?? getSessionId(request);

  const validated = validateSession(sessionId);
  if (!validated.valid) {
    return jsonError(
      request,
      "SESSION_EXPIRED",
      "Sesi telah berakhir atau tidak valid",
      410
    );
  }

  return NextResponse.json({
    valid: true,
    timeRemaining: validated.timeRemaining,
  });
}

/**
 * PUT /api/sessions
 * Refreshes the idle TTL after valid activity (never beyond absolute expiry).
 */
export async function PUT(request: Request) {
  const body = await readJsonBody(request);
  if (!body.ok) {
    return jsonError(request, body.code, body.message, body.status);
  }

  const payload = body.data as { sessionId?: string } | undefined;
  const sessionId = payload?.sessionId ?? getSessionId(request);
  if (!sessionId) {
    return jsonError(request, "SESSION_NOT_FOUND", "Session ID diperlukan", 404);
  }

  if (!refreshSession(sessionId)) {
    return jsonError(
      request,
      "SESSION_EXPIRED",
      "Sesi tidak valid atau telah berakhir",
      410
    );
  }

  return NextResponse.json({ refreshed: true });
}

/**
 * DELETE /api/sessions/current
 * Ends the session, deletes the ephemeral context and clears the cookie.
 */
export async function DELETE(request: Request) {
  const body = await readJsonBody(request);
  if (!body.ok) {
    return jsonError(request, body.code, body.message, body.status);
  }

  const payload = body.data as { sessionId?: string } | undefined;
  const sessionId = payload?.sessionId ?? getSessionId(request);
  if (sessionId) {
    deleteSession(sessionId);
    resetRateLimit(getClientIp(request), sessionId);
  }

  const response = NextResponse.json({ state: "ENDED" });
  response.cookies.set("temara_session", "", {
    httpOnly: true,
    secure: getConfig().isProduction,
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return response;
}
