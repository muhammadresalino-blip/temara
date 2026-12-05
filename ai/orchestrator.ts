import { getConfig } from "@/infrastructure/config/env";
import {
  AIProviderError,
  type AIRequest,
  type AIResponse,
} from "./contracts";
import { getActiveProvider } from "./provider-config";
import { createProviderRegistry, ProviderRegistry } from "./registry";

/**
 * Provider-agnostic orchestration: selection, timeout propagation, bounded
 * retry for transient failures, and a simple circuit breaker.
 * See Architecture.md §14.
 */

export class CircuitBreaker {
  private failures = 0;
  private lastFailure = 0;
  private open = false;
  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;

  constructor(failureThreshold = 5, resetTimeoutMs = 30_000) {
    this.failureThreshold = failureThreshold;
    this.resetTimeoutMs = resetTimeoutMs;
  }

  recordFailure(): void {
    this.failures += 1;
    this.lastFailure = Date.now();
    if (this.failures >= this.failureThreshold) {
      this.open = true;
    }
  }

  recordSuccess(): void {
    this.failures = 0;
    this.open = false;
  }

  canCall(): boolean {
    if (!this.open) return true;
    if (Date.now() - this.lastFailure >= this.resetTimeoutMs) {
      this.failures = 0;
      this.open = false;
      return true;
    }
    return false;
  }

  isOpen(): boolean {
    return this.open;
  }

  reset(): void {
    this.failures = 0;
    this.lastFailure = 0;
    this.open = false;
  }
}

export const aiCircuitBreaker = new CircuitBreaker();

let cachedRegistry: ProviderRegistry | undefined;

export function getProviderRegistry(): ProviderRegistry {
  if (!cachedRegistry) {
    cachedRegistry = createProviderRegistry();
  }
  return cachedRegistry;
}

export function resetAIOrchestratorForTests(): void {
  cachedRegistry = undefined;
  aiCircuitBreaker.reset();
}

function asProviderError(error: unknown, provider: string): AIProviderError {
  if (error instanceof AIProviderError) return error;
  return new AIProviderError("NETWORK_ERROR", provider, { retryable: true });
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export interface OrchestratorDependencies {
  registry?: ProviderRegistry;
  breaker?: CircuitBreaker;
  providerName?: string;
  sleep?: (ms: number) => Promise<void>;
  maxRetries?: number;
}

/**
 * Sends a request to the configured provider.
 *
 * Retries are conservative: only errors marked retryable, at most twice, and
 * never after a non-retryable safety/validation failure. No request is retried
 * blindly after an ambiguous timeout that could duplicate a billed response;
 * the adapter classifies timeouts explicitly.
 */
export async function generateAIResponse(
  request: AIRequest,
  dependencies: OrchestratorDependencies = {}
): Promise<AIResponse> {
  const registry = dependencies.registry ?? getProviderRegistry();
  const breaker = dependencies.breaker ?? aiCircuitBreaker;
  const providerName = dependencies.providerName ?? getActiveProvider();
  const sleep = dependencies.sleep ?? defaultSleep;
  const maxRetries = dependencies.maxRetries ?? 2;

  const provider = registry.get(providerName);

  if (!breaker.canCall()) {
    throw new AIProviderError("CIRCUIT_OPEN", providerName);
  }

  const prepared: AIRequest = {
    ...request,
    timeoutMs: request.timeoutMs ?? getConfig().aiTimeoutMs,
  };

  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await provider.generateResponse(prepared);
      breaker.recordSuccess();
      return response;
    } catch (error) {
      const normalized = asProviderError(error, providerName);
      const canRetry = normalized.retryable && attempt < maxRetries;

      if (canRetry) {
        await sleep(250 * 2 ** attempt);
        continue;
      }

      breaker.recordFailure();
      throw normalized;
    }
  }
}

export interface AIHealth {
  provider: string;
  status: "ok" | "degraded" | "unavailable";
  configured: boolean;
  circuit: "closed" | "open";
}

/**
 * Reports provider health without contacting the vendor. Mock is always
 * available; real providers are degraded when unconfigured or when the
 * circuit is open.
 */
export async function getAIHealth(): Promise<AIHealth> {
  const provider = getActiveProvider();

  if (provider === "mock") {
    const isProduction = getConfig().isProduction;
    return {
      provider,
      status: isProduction ? "degraded" : "ok",
      configured: true,
      circuit: aiCircuitBreaker.isOpen() ? "open" : "closed",
    };
  }

  const configured = Boolean(getConfig().aiApiKey);
  const circuit = aiCircuitBreaker.isOpen() ? "open" : "closed";

  return {
    provider,
    status: configured && circuit === "closed" ? "ok" : "degraded",
    configured,
    circuit,
  };
}
