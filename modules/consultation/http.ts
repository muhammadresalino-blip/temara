import { NextResponse } from "next/server";
import { getConfig } from "@/infrastructure/config/env";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  getClientIp,
  getSessionId,
  jsonError,
  readJsonBody,
} from "@/lib/http";
import { refreshSession, validateSession } from "@/lib/session";
import {
  consultationContinueSchema,
  consultationMessageSchema,
} from "@/schemas/consultation.schema";
import { continueConsultation, respondToMessage } from "./service";

/**
 * Shared HTTP layer for the consultation endpoints. The v1 routes use it
 * directly; the legacy `/api/chat` route adapts the response shape.
 */

const NO_STORE = { "cache-control": "no-store" };

function sessionError(request: Request): Response {
  return jsonError(
    request,
    "SESSION_EXPIRED",
    "Sesi telah berakhir. Silakan mulai sesi baru.",
    410
  );
}

function rateLimitError(
  request: Request,
  resetAt: number
): Response {
  const retryAfter = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
  return jsonError(
    request,
    "RATE_LIMITED",
    "Terlalu banyak pesan, coba lagi dalam beberapa menit.",
    429,
    { "retry-after": String(retryAfter) }
  );
}

export async function handleConsultationMessage(
  request: Request
): Promise<Response> {
  const body = await readJsonBody(request);
  if (!body.ok) {
    return jsonError(request, body.code, body.message, body.status);
  }

  const parsed = consultationMessageSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(
      request,
      "INVALID_REQUEST",
      `Pesan wajib berupa teks (1-${getConfig().maxMessageChars} karakter)`,
      400
    );
  }

  const sessionId = getSessionId(request);
  const validated = await validateSession(sessionId);
  if (!validated.valid || !sessionId) {
    return sessionError(request);
  }

  const rate = checkRateLimit(getClientIp(request), sessionId);
  if (rate.limited) {
    return rateLimitError(request, rate.resetAt);
  }

  const result = await respondToMessage({
    sessionId,
    message: parsed.data.message,
  });

  await refreshSession(sessionId);

  return NextResponse.json(result, { headers: NO_STORE });
}

export async function handleConsultationContinue(
  request: Request
): Promise<Response> {
  const body = await readJsonBody(request);
  if (!body.ok) {
    return jsonError(request, body.code, body.message, body.status);
  }

  const parsed = consultationContinueSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(
      request,
      "INVALID_REQUEST",
      'Intent harus bernilai "continue".',
      400
    );
  }

  const sessionId = getSessionId(request);
  const validated = await validateSession(sessionId);
  if (!validated.valid || !sessionId) {
    return sessionError(request);
  }

  const rate = checkRateLimit(getClientIp(request), sessionId);
  if (rate.limited) {
    return rateLimitError(request, rate.resetAt);
  }

  const result = await continueConsultation({
    sessionId,
    intent: parsed.data.intent,
  });

  await refreshSession(sessionId);

  return NextResponse.json(result, { headers: NO_STORE });
}
