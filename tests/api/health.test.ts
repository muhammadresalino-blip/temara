import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as healthRoute } from "@/app/api/health/route";
import { GET as v1HealthRoute } from "@/app/api/v1/health/route";
import { resetAIOrchestratorForTests } from "@/ai/orchestrator";
import { resetConfigCache } from "@/infrastructure/config/env";

beforeEach(() => {
  resetAIOrchestratorForTests();
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetConfigCache();
  resetAIOrchestratorForTests();
});

describe("GET /api/health", () => {
  it("reports component status without configuration detail", async () => {
    vi.stubEnv("AI_PROVIDER", "mock");
    resetConfigCache();

    const response = await healthRoute();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const text = await response.text();
    const data = JSON.parse(text);

    expect(data).toEqual({
      status: "ok",
      service: "temara",
      services: {
        application: "ok",
        sessionStore: "ok",
        aiProvider: "ok",
      },
    });

    // No secrets, model names, endpoints, or prompts.
    expect(text).not.toMatch(/api[_-]?key/i);
    expect(text).not.toContain("secret");
    expect(text).not.toContain("openai.com");
    expect(text).not.toContain("anthropic.com");
  });

  it("marks a production mock as degraded so it is never presented as real AI", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AI_PROVIDER", "mock");
    resetConfigCache();

    const response = await healthRoute();
    const data = await response.json();

    expect(data.status).toBe("ok");
    expect(data.services.aiProvider).toBe("degraded");
  });

  it("marks a production rule-based provider as degraded so it is never presented as real AI", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AI_PROVIDER", "saya-sendiri");
    resetConfigCache();

    const response = await healthRoute();
    const data = await response.json();

    expect(data.status).toBe("ok");
    expect(data.services.aiProvider).toBe("degraded");
  });

  it("reports a configured real provider as degraded when no key is present", async () => {
    vi.stubEnv("AI_PROVIDER", "openai");
    vi.stubEnv("AI_API_KEY", "");
    resetConfigCache();

    const response = await healthRoute();
    const data = await response.json();

    expect(data.status).toBe("ok");
    expect(data.services.aiProvider).toBe("degraded");
  });

  it("stays healthy when the real provider is configured", async () => {
    vi.stubEnv("AI_PROVIDER", "anthropic");
    vi.stubEnv("AI_API_KEY", "test-key");
    resetConfigCache();

    const response = await healthRoute();
    const data = await response.json();

    expect(data.services.aiProvider).toBe("ok");
  });
});

describe("GET /api/v1/health", () => {
  it("shares the same contract as the legacy route", async () => {
    const legacy = await (await healthRoute()).json();
    const v1 = await (await v1HealthRoute()).json();

    expect(v1).toEqual(legacy);
  });
});
