import { NextResponse } from "next/server";
import { createSession, validateSession, refreshSession, deleteSession, cleanupExpiredSessions } from "@/lib/session";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";

// Standard error responses per API.md
type ErrorResponse =
  | { type: "VALIDATION_ERROR"; message: string }
  | { type: "CONSENT_REQUIRED"; message: string }
  | { type: "SESSION_NOT_FOUND"; message: string }
  | { type: "SESSION_EXPIRED"; message: string }
  | { type: "RATE_LIMITED"; message: string }
  | { type: "AI_UNAVAILABLE"; message: string };

// POST /api/sessions - Creates a temporary session after consent
export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Validate that privacy notice was accepted
    if (!body?.privacyNoticeAccepted) {
      return NextResponse.json(
        { type: "CONSENT_REQUIRED", message: "Privacy notice must be accepted to continue" },
        { status: 403 }
      );
    }

    // Rate limit check (per IP, no session yet since this is the first request)
    // In a real implementation, we'd get the real IP from the request
    const ip = "127.0.0.1"; // Would be req.ip or from proxy headers

    const rateCheck = checkRateLimit(ip);
    if (rateCheck.limited) {
      return NextResponse.json(
        { type: "RATE_LIMITED", message: "Terlalu banyak permintaan, coba lagi dalam beberapa menit" },
        { status: 429 }
      );
    }

    // Create session
    const session = createSession();
    const expiresInSeconds = session.expiresInSeconds;
    const absoluteExpiresInSeconds = session.absoluteExpiresInSeconds;

    // Set session token as HttpOnly cookie
    // Per API.md: "prefer setting the session token as an HttpOnly cookie rather than exposing it to JavaScript"
    // Per Security.md: cookie Secure, HttpOnly, SameSite
    const response = NextResponse.json({
      sessionId: session.sessionId,
      expiresInSeconds,
      absoluteExpiresInSeconds,
    });

    // Configure the session cookie
    // HttpOnly: not accessible to JavaScript
    // Secure: only over HTTPS (will be set by hosting, but we specify the attribute)
    // SameSite: Strict for maximum security in anonymous flow
    response.cookies.set("temara_session", session.sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production", // Secure in production
      sameSite: "strict",
      path: "/",
      maxAge: expiresInSeconds, // Cookie expires when TTL ends
      // SameSite: "lax" could be used if cross-site navigation is needed,
      // but Strict is safer for anonymous mental wellness platform
    });

    return response;
  } catch (error) {
    console.error("Error creating session:", error);
    return NextResponse.json(
      { type: "VALIDATION_ERROR", message: "Terjadi kesalahan saat membuat sesi" },
      { status: 500 }
    );
  }
}

// GET /api/sessions - Validate existing session (for debugging/checks)
// DELETE /api/sessions/current - End session and delete ephemeral context
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("id");

  const validated = validateSession(sessionId);

  if (!validated.valid) {
    return NextResponse.json(
      { type: "SESSION_EXPIRED", message: "Sesi telah expired atau tidak valid" },
      { status: 410 }
    );
  }

  return NextResponse.json({
    sessionId: validated.sessionData ? validated.sessionData?.constructor.name || "unknown" : sessionId,
    valid: true,
    timeRemaining: validated.timeRemaining,
  });
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId;

    // If no sessionId provided, try to get from cookie
    const effectiveSessionId = sessionId || "";

    // Delete the session
    const deleted = deleteSession(effectiveSessionId);

    // Also reset rate limit for this client/session
    const ip = "127.0.0.1"; // Would extract from request
    resetRateLimit(ip, effectiveSessionId);

    return NextResponse.json({ state: "ENDED" });
  } catch (error) {
    console.error("Error deleting session:", error);
    return NextResponse.json(
      { message: "Terjadi kesalahan" },
      { status: 500 }
    );
  }
}

// Optional: PUT /api/sessions/current - Refresh session TTL
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId;

    if (!sessionId) {
      return NextResponse.json(
        { message: "Session ID required" },
        { status: 400 }
      );
    }

    const refreshed = refreshSession(sessionId);

    if (!refreshed) {
      return NextResponse.json(
        { message: "Sesi tidak valid atau expired" },
        { status: 410 }
      );
    }

    return NextResponse.json({ refreshed: true });
  } catch (error) {
    console.error("Error refreshing session:", error);
    return NextResponse.json(
      { message: "Terjadi kesalahan" },
      { status: 500 }
    );
  }
}

// Run cleanup periodically (simulated - in production would be a cron job or server-side task)
// cleanupExpiredSessions() // Would be called by a background task