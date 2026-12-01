import { NextResponse } from "next/server";
import {
  validateSession,
  refreshSession,
  appendMessage,
  getMessages,
  markCrisis,
  isCrisis,
} from "@/lib/session";
import { checkRateLimit } from "@/lib/rate-limit";
import { getSessionId, getClientIp } from "@/lib/http";
import {
  validateAIOutput,
  callAIWithCircuitBreaker,
  withBoundedRetry,
} from "@/lib/ai";
import { detectCrisis, filterAIOutput, buildCrisisReply } from "@/lib/safety";
import { chatRequestSchema } from "@/schemas/chat.schema";

/**
 * POST /api/chat
 *
 * Handles a user message inside an active anonymous session.
 * - Validates session, rate limit, and input schema.
 * - Runs the crisis pre-check before any provider call.
 * - Sends the ephemeral context to the provider from the backend only.
 * - Filters the output before returning it.
 * - Persists nothing beyond the in-memory session (deleted on end/expiry).
 */
export async function POST(request: Request) {
  // 1. Parse + validate request body (no body logging).
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json(
      { type: "VALIDATION_ERROR", message: "Body permintaan tidak valid" },
      { status: 400 }
    );
  }

  const parsed = chatRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { type: "VALIDATION_ERROR", message: "Pesan wajib berupa teks (1-4000 karakter)" },
      { status: 400 }
    );
  }
  const { message } = parsed.data;

  // 2. Session validity.
  const sessionId = getSessionId(request);
  const validated = validateSession(sessionId);
  if (!validated.valid || !sessionId) {
    return NextResponse.json(
      { type: "SESSION_EXPIRED", message: "Sesi telah berakhir. Silakan mulai sesi baru." },
      { status: 410 }
    );
  }

  // 3. Rate limit per session/IP.
  const ip = getClientIp(request);
  const rate = checkRateLimit(ip, sessionId);
  if (rate.limited) {
    return NextResponse.json(
      { type: "RATE_LIMITED", message: "Terlalu banyak pesan, coba lagi dalam beberapa menit." },
      { status: 429 }
    );
  }

  // Refresh idle TTL after valid activity.
  refreshSession(sessionId);

  // 4. If the session already entered crisis, keep suppressing ordinary chat flow.
  if (isCrisis(sessionId)) {
    return NextResponse.json(buildCrisisReply());
  }

  // 5. Crisis pre-check on the new message.
  const crisisCheck = detectCrisis(message);
  if (crisisCheck.isCrisis) {
    markCrisis(sessionId);
    return NextResponse.json(buildCrisisReply());
  }

  // 6. Build the ephemeral context and call the provider from the backend only.
  appendMessage(sessionId, { role: "user", content: message });
  const context = getMessages(sessionId).map((m) => ({ role: m.role, content: m.content }));

  let aiResponse: string;
  try {
    aiResponse = await withBoundedRetry(() => callAIWithCircuitBreaker(context));
  } catch {
    // Generic message; never echo provider internals or prompts.
    return NextResponse.json(
      {
        type: "AI_UNAVAILABLE",
        message: "Maaf, layanan AI sementara tidak tersedia. Anda tetap dapat mengakses edukasi.",
      },
      { status: 503 }
    );
  }

  // 7. Safety-validate + filter output before returning.
  const safeReply = filterAIOutput(validateAIOutput(aiResponse));
  appendMessage(sessionId, { role: "assistant", content: safeReply });
  refreshSession(sessionId);

  return NextResponse.json({
    state: "ACTIVE",
    reply: safeReply,
    remainingIdleSeconds: Math.floor(validated.timeRemaining?.idleSeconds ?? 1800),
  });
}