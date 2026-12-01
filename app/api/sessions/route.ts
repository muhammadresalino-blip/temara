import { NextResponse } from "next/server";
import {
  createSession,
  validateSession,
  refreshSession,
  deleteSession,
  cleanupExpiredSessions,
} from "@/lib/session";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";
import { getClientIp, getSessionId } from "@/lib/http";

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
  let body: { privacyNoticeAccepted?: boolean } = {};

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { type: "VALIDATION_ERROR", message: "Body permintaan tidak valid" },
      { status: 400 }
    );
  }

  if (body.privacyNoticeAccepted !== true) {
    return NextResponse.json(
      {
        type: "CONSENT_REQUIRED",
        message: "Pemberitahuan privasi harus disetujui sebelum memulai sesi",
      },
      { status: 403 }
    );
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit(ip);
  if (rate.limited) {
    return NextResponse.json(
      {
        type: "RATE_LIMITED",
        message: "Terlalu banyak permintaan. Coba lagi dalam beberapa menit.",
      },
      { status: 429 }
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
    secure: process.env.NODE_ENV === "production",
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
    return NextResponse.json(
      { type: "SESSION_EXPIRED", message: "Sesi telah berakhir atau tidak valid" },
      { status: 410 }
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
  let body: { sessionId?: string } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const sessionId = body.sessionId ?? getSessionId(request);
  if (!sessionId) {
    return NextResponse.json(
      { type: "SESSION_NOT_FOUND", message: "Session ID diperlukan" },
      { status: 404 }
    );
  }

  if (!refreshSession(sessionId)) {
    return NextResponse.json(
      { type: "SESSION_EXPIRED", message: "Sesi tidak valid atau telah berakhir" },
      { status: 410 }
    );
  }

  return NextResponse.json({ refreshed: true });
}

/**
 * DELETE /api/sessions/current
 * Ends the session, deletes the ephemeral context and clears the cookie.
 */
export async function DELETE(request: Request) {
  let body: { sessionId?: string } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const sessionId = body.sessionId ?? getSessionId(request);
  if (sessionId) {
    deleteSession(sessionId);
    resetRateLimit(getClientIp(request), sessionId);
  }

  const response = NextResponse.json({ state: "ENDED" });
  response.cookies.set("temara_session", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return response;
}
