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
import {
  getSessionId,
  getClientIp,
  jsonError,
  readJsonBody,
} from "@/lib/http";
import { getConfig } from "@/infrastructure/config/env";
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
  const body = await readJsonBody(request);
  if (!body.ok) {
    return jsonError(request, body.code, body.message, body.status);
  }

  const parsed = chatRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(
      request,
      "INVALID_REQUEST",
      `Pesan wajib berupa teks (1-${getConfig().maxMessageChars} karakter)`,
      400
    );
  }
  const { message } = parsed.data;

  // 2. Session validity.
  const sessionId = getSessionId(request);
  const validated = await validateSession(sessionId);
  if (!validated.valid || !sessionId) {
    return jsonError(
      request,
      "SESSION_EXPIRED",
      "Sesi telah berakhir. Silakan mulai sesi baru.",
      410
    );
  }

  // 3. Rate limit per session/IP.
  const ip = getClientIp(request);
  const rate = checkRateLimit(ip, sessionId);
  if (rate.limited) {
    const retryAfter = Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000));
    return jsonError(
      request,
      "RATE_LIMITED",
      "Terlalu banyak pesan, coba lagi dalam beberapa menit.",
      429,
      { "retry-after": String(retryAfter) }
    );
  }

  // Refresh idle TTL after valid activity.
  await refreshSession(sessionId);

  // 4. If the session already entered crisis, keep suppressing ordinary chat flow.
  if (await isCrisis(sessionId)) {
    return NextResponse.json(buildCrisisReply());
  }

  // 5. Crisis pre-check on the new message.
  const crisisCheck = detectCrisis(message);
  if (crisisCheck.isCrisis) {
    await markCrisis(sessionId);
    return NextResponse.json(buildCrisisReply());
  }

  // 6. Build the ephemeral context and call the provider from the backend only.
  await appendMessage(sessionId, { role: "user", content: message });
  const context = (await getMessages(sessionId)).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  let aiResponse: string;
  try {
    aiResponse = await withBoundedRetry(() => callAIWithCircuitBreaker(context));
  } catch {
    // Generic message; never echo provider internals or prompts.
    return jsonError(
      request,
      "AI_PROVIDER_UNAVAILABLE",
      "Maaf, layanan AI sementara tidak tersedia. Anda tetap dapat mengakses edukasi.",
      503
    );
  }

  // 7. Safety-validate + filter output before returning.
  const safeReply = filterAIOutput(validateAIOutput(aiResponse));
  await appendMessage(sessionId, { role: "assistant", content: safeReply });
  await refreshSession(sessionId);

  return NextResponse.json({
    state: "ACTIVE",
    reply: safeReply,
    remainingIdleSeconds: Math.floor(
      validated.timeRemaining?.idleSeconds ?? getConfig().sessionIdleTtlSeconds
    ),
  });
}