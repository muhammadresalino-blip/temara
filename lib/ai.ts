/**
 * AI application service.
 *
 * Provider selection, retry, circuit breaking, and timeout live in
 * `ai/orchestrator.ts`. This module keeps the output safety checks that apply
 * to every provider (Security.md §7).
 */

import type { AIMessage } from "@/ai/contracts";
import {
  aiCircuitBreaker,
  generateAIResponse,
} from "@/ai/orchestrator";
import { findUnsafeOutput } from "./safety";
import type { ChatMessage } from "./ai-provider-factory";

export { aiCircuitBreaker };

function toAIMessages(messages: ChatMessage[]): AIMessage[] {
  return messages.map((message) => ({
    role:
      message.role === "system" || message.role === "assistant"
        ? message.role
        : "user",
    content: message.content,
  }));
}

/**
 * Calls the configured provider and returns normalized text.
 * The caller must still validate/filter the output before display.
 */
export async function callAIProvider(
  messages: ChatMessage[],
  options: { systemPrompt?: string } = {}
): Promise<string> {
  const response = await generateAIResponse({
    messages: toAIMessages(messages),
    systemPrompt: options.systemPrompt,
  });
  return response.content;
}

/**
 * Backwards-compatible alias. Circuit breaking now happens inside
 * `generateAIResponse`, so this no longer wraps an additional breaker.
 */
export async function callAIWithCircuitBreaker(
  messages: ChatMessage[],
  options: { systemPrompt?: string } = {}
): Promise<string> {
  return callAIProvider(messages, options);
}

/**
 * Validasi output AI sebelum dikembalikan ke user.
 * Per Security.md: filter diagnosis, resep obat, klaim kepastian, saran berbahaya.
 */
export function validateAIOutput(rawOutput: string): string {
  let output = rawOutput.trim();

  if (findUnsafeOutput(output)) {
    return "Saya tidak dapat memberikan informasi tentang hal tersebut. Untuk pertanyaan tentang kesehatan mental, saya di sini untuk mendengarkan dan memberikan dukungan umum.";
  }

  const hasDisclaimer =
    /(bukan diagnosis|bukan resep|tidak mengganti profesional|hanyalah saran umum)/i.test(
      output
    );
  if (!hasDisclaimer && output.length > 50) {
    output +=
      "\n\nCatatan: Ini adalah saran umum, bukan diagnosis atau pengganti bantuan profesional.";
  }

  return output;
}

/**
 * @deprecated Retry is handled by `generateAIResponse` with retryable errors.
 * Kept as a generic helper for callers outside the chat flow.
 */
export async function withBoundedRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 2,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      const message = (error as Error).message?.toLowerCase() || "";
      const isTransient =
        message.includes("timeout") ||
        message.includes("rate limit") ||
        message.includes("503") ||
        message.includes("500") ||
        message.includes("connection") ||
        message.includes("network") ||
        (error as Error).name === "AbortError";

      if (attempt < maxRetries && isTransient) {
        const delay = baseDelay * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
      throw error;
    }
  }

  throw lastError || new Error("Unknown error after retries");
}
