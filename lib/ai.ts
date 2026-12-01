/**
 * AI Adapter Module
 *
 * Mendelegasikan pemanggilan provider ke lib/ai-provider-factory.ts,
 * dan menyediakan safety/validasi output yang berlaku untuk SEMUA provider.
 *
 * Per Security.md, OPENCODE.md, Architecture.md: AI keys only on server.
 * Per Agend.md Milestone 0: provider selection after DPA review.
 */

import { getActiveProvider } from "./ai-provider-config";
import { callProviderWithConfig, type ChatMessage } from "./ai-provider-factory";
import { findUnsafeOutput } from "./safety";

/**
 * Panggil AI provider aktif (dari environment) dengan messages dari user.
 * Provider sesungguhnya dipilih oleh lib/ai-provider-config.ts.
 *
 * @param messages Array of message objects with role and content
 * @returns AI response text (belum difilter)
 */
export async function callAIProvider(messages: ChatMessage[]): Promise<string> {
  const provider = getActiveProvider();
  return callProviderWithConfig(provider, messages);
}

/**
 * Validasi output AI sebelum dikembalikan ke user.
 * Per Security.md: filter diagnosis, resep obat, klaim kepastian, saran berbahaya.
 *
 * @param rawOutput Output mentah dari AI
 * @returns Output yang telah divalidasi
 */
export function validateAIOutput(rawOutput: string): string {
  let output = rawOutput.trim();

  if (findUnsafeOutput(output)) {
    return "Saya tidak dapat memberikan informasi tentang hal tersebut. Untuk pertanyaan tentang kesehatan mental, saya di sini untuk mendengarkan dan memberikan dukungan umum.";
  }

  const hasDisclaimer = /(bukan diagnosis|bukan resep|tidak mengganti profesional|hanyalah saran umum)/i.test(output);
  if (!hasDisclaimer && output.length > 50) {
    output += "\n\nCatatan: Ini adalah saran umum, bukan diagnosis atau pengganti bantuan profesional.";
  }

  return output;
}

/**
 * Bounded retry untuk AI provider call.
 * Per Architecture.md: provider timeout and bounded retry only for safe transient errors.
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

/**
 * Circuit breaker sederhana untuk provider AI.
 * Per Architecture.md: circuit breaker or temporary disable switch if provider is unhealthy.
 */
class CircuitBreaker {
  private failures = 0;
  private lastFailure = 0;
  private readonly failureThreshold = 5;
  private readonly resetTimeout = 30000;
  private isOpen = false;

  recordFailure(): void {
    this.failures++;
    this.lastFailure = Date.now();
    if (this.failures >= this.failureThreshold) {
      this.isOpen = true;
    }
  }

  recordSuccess(): void {
    this.failures = 0;
    this.isOpen = false;
  }

  canCall(): boolean {
    if (!this.isOpen) return true;
    const elapsed = Date.now() - this.lastFailure;
    if (elapsed >= this.resetTimeout) {
      this.isOpen = false;
      this.failures = 0;
      return true;
    }
    return false;
  }
}

export const aiCircuitBreaker = new CircuitBreaker();

/**
 * Wrapper yang memeriksa circuit breaker sebelum memanggil provider.
 */
export async function callAIWithCircuitBreaker(messages: ChatMessage[]): Promise<string> {
  if (!aiCircuitBreaker.canCall()) {
    throw new Error("Layanan AI sementara tidak tersedia. Silakan coba lagi nanti atau akses edukasi.");
  }
  try {
    const result = await callAIProvider(messages);
    aiCircuitBreaker.recordSuccess();
    return result;
  } catch (error) {
    aiCircuitBreaker.recordFailure();
    throw error;
  }
}