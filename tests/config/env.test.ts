import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getConfig,
  parseConfig,
  resetConfigCache,
} from "@/infrastructure/config/env";

afterEach(() => {
  vi.unstubAllEnvs();
  resetConfigCache();
});

describe("parseConfig defaults", () => {
  it("matches the documented defaults", () => {
    const config = parseConfig({});

    expect(config.nodeEnv).toBe("development");
    expect(config.isProduction).toBe(false);
    expect(config.appUrl).toBe("http://localhost:3000");

    expect(config.sessionIdleTtlSeconds).toBe(1800);
    expect(config.sessionMaxTtlSeconds).toBe(7200);
    expect(config.sessionIdleTtlMs).toBe(1_800_000);
    expect(config.sessionMaxTtlMs).toBe(7_200_000);
    expect(config.sessionStoreUrl).toBeUndefined();

    expect(config.aiProvider).toBe("saya-sendiri");
    expect(config.aiApiKey).toBeUndefined();
    expect(config.aiTimeoutMs).toBe(30_000);
    expect(config.aiMaxOutputTokens).toBe(1200);

    expect(config.rateLimitMax).toBe(20);
    expect(config.rateLimitWindowSeconds).toBe(60);
    expect(config.rateLimitWindowMs).toBe(60_000);

    expect(config.maxMessageChars).toBe(4000);
    expect(config.maxRequestBytes).toBe(16_384);
  });
});

describe("parseConfig overrides", () => {
  it("coerces numbers and derives millisecond values", () => {
    const config = parseConfig({
      NODE_ENV: "production",
      SESSION_IDLE_TTL_SECONDS: "600",
      SESSION_MAX_TTL_SECONDS: "1200",
      SESSION_STORE_URL: "redis://localhost:6379",
      SESSION_STORE_TOKEN: "secret-token",
      RATE_LIMIT_MAX: "33",
      RATE_LIMIT_WINDOW_SECONDS: "30",
      AI_PROVIDER: "openai",
      AI_MODEL: "gpt-test",
      AI_TIMEOUT_MS: "5000",
      AI_MAX_OUTPUT_TOKENS: "800",
      MAX_MESSAGE_CHARS: "2000",
      MAX_REQUEST_BYTES: "8000",
    });

    expect(config.isProduction).toBe(true);
    expect(config.sessionIdleTtlMs).toBe(600_000);
    expect(config.sessionMaxTtlMs).toBe(1_200_000);
    expect(config.sessionStoreUrl).toBe("redis://localhost:6379");
    expect(config.sessionStoreToken).toBe("secret-token");
    expect(config.rateLimitMax).toBe(33);
    expect(config.rateLimitWindowMs).toBe(30_000);
    expect(config.aiProvider).toBe("openai");
    expect(config.aiModel).toBe("gpt-test");
    expect(config.aiTimeoutMs).toBe(5000);
    expect(config.aiMaxOutputTokens).toBe(800);
    expect(config.maxMessageChars).toBe(2000);
    expect(config.maxRequestBytes).toBe(8000);
  });

  it("prefers AI_API_KEY and falls back to AI_PROVIDER_KEY", () => {
    expect(
      parseConfig({
        AI_API_KEY: "primary-key",
        AI_PROVIDER_KEY: "legacy-key",
      }).aiApiKey
    ).toBe("primary-key");

    expect(parseConfig({ AI_PROVIDER_KEY: "legacy-key" }).aiApiKey).toBe(
      "legacy-key"
    );
  });

  it("treats empty strings as unset", () => {
    const config = parseConfig({
      AI_PROVIDER: "",
      AI_MODEL: "",
      AI_API_KEY: "",
      AI_PROVIDER_KEY: "",
      SESSION_STORE_URL: "",
    });

    expect(config.aiProvider).toBe("saya-sendiri");
    expect(config.aiModel).toBeUndefined();
    expect(config.aiApiKey).toBeUndefined();
    expect(config.sessionStoreUrl).toBeUndefined();
  });
});

describe("parseConfig validation", () => {
  it("rejects an unknown provider", () => {
    expect(() => parseConfig({ AI_PROVIDER: "unknown" })).toThrow(
      /AI_PROVIDER/
    );
  });

  it("rejects an idle TTL above the absolute TTL", () => {
    expect(() =>
      parseConfig({
        SESSION_IDLE_TTL_SECONDS: "7200",
        SESSION_MAX_TTL_SECONDS: "1800",
      })
    ).toThrow(/SESSION_MAX_TTL_SECONDS/);
  });

  it("rejects a non-positive rate limit", () => {
    expect(() => parseConfig({ RATE_LIMIT_MAX: "0" })).toThrow(
      /RATE_LIMIT_MAX/
    );
  });

  it("rejects a request limit smaller than the message limit", () => {
    expect(() =>
      parseConfig({
        MAX_MESSAGE_CHARS: "5000",
        MAX_REQUEST_BYTES: "4000",
      })
    ).toThrow(/MAX_REQUEST_BYTES/);
  });

  it("does not echo secret values in the error", () => {
    expect(() =>
      parseConfig({ AI_TIMEOUT_MS: "not-a-number", AI_API_KEY: "super-secret" })
    ).toThrow(/AI_TIMEOUT_MS/);

    try {
      parseConfig({ AI_TIMEOUT_MS: "not-a-number", AI_API_KEY: "super-secret" });
    } catch (error) {
      expect((error as Error).message).not.toContain("super-secret");
    }
  });
});

describe("getConfig cache", () => {
  it("parses once until the cache is reset", () => {
    vi.stubEnv("RATE_LIMIT_MAX", "33");
    resetConfigCache();
    expect(getConfig().rateLimitMax).toBe(33);

    vi.stubEnv("RATE_LIMIT_MAX", "44");
    expect(getConfig().rateLimitMax).toBe(33);

    resetConfigCache();
    expect(getConfig().rateLimitMax).toBe(44);
  });
});
