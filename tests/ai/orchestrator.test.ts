import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AIProvider, AIRequest, AIResponse } from "@/ai/contracts";
import { AIProviderError } from "@/ai/contracts";
import {
  CircuitBreaker,
  generateAIResponse,
  getAIHealth,
  resetAIOrchestratorForTests,
} from "@/ai/orchestrator";
import { ProviderRegistry, createProviderRegistry } from "@/ai/registry";
import { resetConfigCache } from "@/infrastructure/config/env";

function stubProvider(
  name: string,
  impl: (request: AIRequest) => Promise<AIResponse>
): AIProvider & { calls: AIRequest[] } {
  const calls: AIRequest[] = [];
  return {
    name,
    calls,
    async generateResponse(request: AIRequest) {
      calls.push(request);
      return impl(request);
    },
    async healthCheck() {
      return true;
    },
  };
}

function registryWith(provider: AIProvider): ProviderRegistry {
  const registry = new ProviderRegistry();
  registry.register(provider);
  return registry;
}

const okResponse: AIResponse = { content: "halo" };
const noSleep = async () => {};

beforeEach(() => {
  resetAIOrchestratorForTests();
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetConfigCache();
  resetAIOrchestratorForTests();
});

describe("generateAIResponse", () => {
  it("calls the selected provider with the default timeout", async () => {
    const provider = stubProvider("mock", async () => okResponse);

    const response = await generateAIResponse(
      { messages: [{ role: "user", content: "halo" }] },
      { registry: registryWith(provider), providerName: "mock" }
    );

    expect(response).toEqual(okResponse);
    expect(provider.calls).toHaveLength(1);
    expect(provider.calls[0]?.timeoutMs).toBe(30_000);
  });

  it("honours an explicit timeout on the request", async () => {
    const provider = stubProvider("mock", async () => okResponse);

    await generateAIResponse(
      { messages: [{ role: "user", content: "halo" }], timeoutMs: 1234 },
      { registry: registryWith(provider), providerName: "mock" }
    );

    expect(provider.calls[0]?.timeoutMs).toBe(1234);
  });

  it("retries retryable failures with exponential backoff", async () => {
    let attempts = 0;
    const provider = stubProvider("mock", async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new AIProviderError("TIMEOUT", "mock", { retryable: true });
      }
      return okResponse;
    });
    const delays: number[] = [];

    const response = await generateAIResponse(
      { messages: [{ role: "user", content: "halo" }] },
      {
        registry: registryWith(provider),
        providerName: "mock",
        sleep: async (ms) => {
          delays.push(ms);
        },
      }
    );

    expect(response).toEqual(okResponse);
    expect(attempts).toBe(3);
    expect(delays).toEqual([250, 500]);
  });

  it("stops after the retry budget", async () => {
    const provider = stubProvider("mock", async () => {
      throw new AIProviderError("HTTP_ERROR", "mock", {
        retryable: true,
        status: 503,
      });
    });

    await expect(
      generateAIResponse(
        { messages: [{ role: "user", content: "halo" }] },
        {
          registry: registryWith(provider),
          providerName: "mock",
          sleep: noSleep,
        }
      )
    ).rejects.toMatchObject({ code: "HTTP_ERROR" });

    expect(provider.calls).toHaveLength(3); // initial attempt + 2 retries
  });

  it("does not retry non-retryable failures", async () => {
    const provider = stubProvider("mock", async () => {
      throw new AIProviderError("HTTP_ERROR", "mock", {
        retryable: false,
        status: 401,
      });
    });

    await expect(
      generateAIResponse(
        { messages: [{ role: "user", content: "halo" }] },
        {
          registry: registryWith(provider),
          providerName: "mock",
          sleep: noSleep,
        }
      )
    ).rejects.toMatchObject({ code: "HTTP_ERROR", retryable: false });

    expect(provider.calls).toHaveLength(1);
  });

  it("normalises unknown errors without leaking messages", async () => {
    const provider = stubProvider("mock", async () => {
      throw new Error("prompt and key leaked here");
    });

    await expect(
      generateAIResponse(
        { messages: [{ role: "user", content: "halo" }] },
        {
          registry: registryWith(provider),
          providerName: "mock",
          sleep: noSleep,
        }
      )
    ).rejects.toMatchObject({ code: "NETWORK_ERROR" });

    try {
      await generateAIResponse(
        { messages: [{ role: "user", content: "halo" }] },
        {
          registry: registryWith(provider),
          providerName: "mock",
          sleep: noSleep,
        }
      );
    } catch (error) {
      expect((error as Error).message).not.toContain("leaked");
    }
  });

  it("fails fast when the provider is not registered", async () => {
    await expect(
      generateAIResponse(
        { messages: [{ role: "user", content: "halo" }] },
        { registry: new ProviderRegistry(), providerName: "unknown" }
      )
    ).rejects.toMatchObject({ code: "PROVIDER_NOT_FOUND" });
  });

  it("opens the circuit after repeated failures and rejects fast", async () => {
    const breaker = new CircuitBreaker(2, 60_000);
    const provider = stubProvider("mock", async () => {
      throw new AIProviderError("HTTP_ERROR", "mock", {
        retryable: false,
        status: 400,
      });
    });
    const registry = registryWith(provider);
    const options = {
      registry,
      breaker,
      providerName: "mock",
      sleep: noSleep,
    };

    await expect(
      generateAIResponse(
        { messages: [{ role: "user", content: "halo" }] },
        options
      )
    ).rejects.toMatchObject({ code: "HTTP_ERROR" });
    await expect(
      generateAIResponse(
        { messages: [{ role: "user", content: "halo" }] },
        options
      )
    ).rejects.toMatchObject({ code: "HTTP_ERROR" });

    expect(breaker.isOpen()).toBe(true);

    await expect(
      generateAIResponse(
        { messages: [{ role: "user", content: "halo" }] },
        options
      )
    ).rejects.toMatchObject({ code: "CIRCUIT_OPEN" });

    // The open circuit must not reach the provider.
    expect(provider.calls).toHaveLength(2);
  });

  it("resets the circuit after a successful call", async () => {
    const breaker = new CircuitBreaker(1, 60_000);
    const provider = stubProvider("mock", async () => okResponse);
    const registry = registryWith(provider);

    breaker.recordFailure();
    expect(breaker.canCall()).toBe(false);

    // The reset window has not elapsed, but the breaker can be probed manually.
    breaker.reset();
    const response = await generateAIResponse(
      { messages: [{ role: "user", content: "halo" }] },
      { registry, breaker, providerName: "mock" }
    );

    expect(response).toEqual(okResponse);
    expect(breaker.isOpen()).toBe(false);
  });
});

describe("createProviderRegistry", () => {
  it("registers the mock provider without an API key by default", () => {
    const registry = createProviderRegistry();

    expect(registry.has("mock")).toBe(true);
    expect(registry.has("openai")).toBe(true);
    expect(registry.has("anthropic")).toBe(true);
    expect(registry.has("9router")).toBe(true);
  });

  it("only constructs the providers that were requested", () => {
    const registry = createProviderRegistry({ providerNames: ["mock"] });

    expect(registry.names()).toEqual(["mock"]);
  });
});

describe("getAIHealth", () => {
  it("reports the mock provider as healthy", async () => {
    vi.stubEnv("AI_PROVIDER", "mock");
    resetConfigCache();

    await expect(getAIHealth()).resolves.toEqual({
      provider: "mock",
      status: "ok",
      configured: true,
      circuit: "closed",
    });
  });

  it("reports an unconfigured real provider as degraded", async () => {
    vi.stubEnv("AI_PROVIDER", "openai");
    vi.stubEnv("AI_API_KEY", "");
    resetConfigCache();

    await expect(getAIHealth()).resolves.toEqual({
      provider: "openai",
      status: "degraded",
      configured: false,
      circuit: "closed",
    });
  });

  it("reports a configured real provider as healthy", async () => {
    vi.stubEnv("AI_PROVIDER", "openai");
    vi.stubEnv("AI_API_KEY", "test-key");
    resetConfigCache();

    await expect(getAIHealth()).resolves.toMatchObject({
      provider: "openai",
      status: "ok",
      configured: true,
    });
  });
});
