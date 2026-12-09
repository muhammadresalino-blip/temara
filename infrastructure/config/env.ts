import { z } from "zod";

/**
 * Centralised, validated environment configuration.
 *
 * Every server-side setting the application reads must come from here. Values
 * are validated once and cached; tests can call `resetConfigCache()` after
 * changing `process.env`. Error messages never echo secret values.
 */

const providerSchema = z.enum(["mock", "openai", "anthropic", "9router", "saya-sendiri"]);

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    APP_URL: z.string().url().default("http://localhost:3000"),

    SESSION_IDLE_TTL_SECONDS: z.coerce.number().int().positive().default(1800),
    SESSION_MAX_TTL_SECONDS: z.coerce.number().int().positive().default(7200),
    /**
     * Redis-compatible REST endpoint (for example Upstash). `http(s)://` and
     * `redis://` are both accepted so operators can paste either form; only the
     * REST form is actually dialled by the adapter.
     */
    SESSION_STORE_URL: z
      .string()
      .refine((value) => /^(https?|rediss?):\/\/\S+$/i.test(value), {
        message: "SESSION_STORE_URL harus berupa URL http(s):// atau redis(s)://",
      })
      .optional(),
    /** Bearer token for the REST endpoint. Server-side only; never logged. */
    SESSION_STORE_TOKEN: z.string().trim().min(1).optional(),

    AI_PROVIDER: providerSchema.default("saya-sendiri"),
    AI_API_KEY: z.string().trim().min(1).optional(),
    /** Legacy name kept as an alias during the migration (see D5). */
    AI_PROVIDER_KEY: z.string().trim().min(1).optional(),
    AI_MODEL: z.string().trim().min(1).optional(),
    AI_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(120_000)
      .default(30_000),
    AI_MAX_OUTPUT_TOKENS: z.coerce
      .number()
      .int()
      .min(64)
      .max(8192)
      .default(1200),
    NINE_ROUTER_ENDPOINT: z.string().url().optional(),

    RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(1000).default(20),
    RATE_LIMIT_WINDOW_SECONDS: z.coerce
      .number()
      .int()
      .min(1)
      .max(3600)
      .default(60),

    MAX_MESSAGE_CHARS: z.coerce
      .number()
      .int()
      .min(1)
      .max(20_000)
      .default(4000),
    MAX_REQUEST_BYTES: z.coerce
      .number()
      .int()
      .min(1024)
      .max(1_048_576)
      .default(16_384),
  })
  .superRefine((value, ctx) => {
    if (value.SESSION_MAX_TTL_SECONDS < value.SESSION_IDLE_TTL_SECONDS) {
      ctx.addIssue({
        code: "custom",
        path: ["SESSION_MAX_TTL_SECONDS"],
        message:
          "SESSION_MAX_TTL_SECONDS harus lebih besar atau sama dengan SESSION_IDLE_TTL_SECONDS",
      });
    }

    if (value.MAX_REQUEST_BYTES < value.MAX_MESSAGE_CHARS) {
      ctx.addIssue({
        code: "custom",
        path: ["MAX_REQUEST_BYTES"],
        message: "MAX_REQUEST_BYTES harus lebih besar dari MAX_MESSAGE_CHARS",
      });
    }
  });

export type AiProviderName = z.infer<typeof providerSchema>;

export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  isProduction: boolean;
  appUrl: string;

  sessionIdleTtlSeconds: number;
  sessionMaxTtlSeconds: number;
  sessionIdleTtlMs: number;
  sessionMaxTtlMs: number;
  sessionStoreUrl: string | undefined;
  sessionStoreToken: string | undefined;

  aiProvider: AiProviderName;
  /** Resolved key: AI_API_KEY wins over the AI_PROVIDER_KEY alias. */
  aiApiKey: string | undefined;
  aiModel: string | undefined;
  aiTimeoutMs: number;
  aiMaxOutputTokens: number;
  nineRouterEndpoint: string | undefined;

  rateLimitMax: number;
  rateLimitWindowSeconds: number;
  rateLimitWindowMs: number;

  maxMessageChars: number;
  maxRequestBytes: number;
}

/**
 * Empty strings in `.env` files are treated as "not set" so that
 * `AI_MODEL=` falls back to the documented default instead of failing.
 */
function withoutEmptyValues(
  raw: Record<string, string | undefined>
): Record<string, string | undefined> {
  return Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [
      key,
      typeof value === "string" && value.trim() === "" ? undefined : value,
    ])
  );
}

function formatIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.join(".") || "environment";
      return `${path}: ${issue.message}`;
    })
    .join("; ");
}

/**
 * Pure parser used by tests and by `getConfig()`.
 *
 * @throws Error with a path-only description when the environment is invalid.
 */
export function parseConfig(
  raw: Record<string, string | undefined> = process.env
): AppConfig {
  const result = envSchema.safeParse(withoutEmptyValues(raw));

  if (!result.success) {
    throw new Error(
      `Konfigurasi environment tidak valid: ${formatIssues(result.error)}`
    );
  }

  const env = result.data;

  return {
    nodeEnv: env.NODE_ENV,
    isProduction: env.NODE_ENV === "production",
    appUrl: env.APP_URL,

    sessionIdleTtlSeconds: env.SESSION_IDLE_TTL_SECONDS,
    sessionMaxTtlSeconds: env.SESSION_MAX_TTL_SECONDS,
    sessionIdleTtlMs: env.SESSION_IDLE_TTL_SECONDS * 1000,
    sessionMaxTtlMs: env.SESSION_MAX_TTL_SECONDS * 1000,
    sessionStoreUrl: env.SESSION_STORE_URL,
    sessionStoreToken: env.SESSION_STORE_TOKEN,

    aiProvider: env.AI_PROVIDER,
    aiApiKey: env.AI_API_KEY ?? env.AI_PROVIDER_KEY,
    aiModel: env.AI_MODEL,
    aiTimeoutMs: env.AI_TIMEOUT_MS,
    aiMaxOutputTokens: env.AI_MAX_OUTPUT_TOKENS,
    nineRouterEndpoint: env.NINE_ROUTER_ENDPOINT,

    rateLimitMax: env.RATE_LIMIT_MAX,
    rateLimitWindowSeconds: env.RATE_LIMIT_WINDOW_SECONDS,
    rateLimitWindowMs: env.RATE_LIMIT_WINDOW_SECONDS * 1000,

    maxMessageChars: env.MAX_MESSAGE_CHARS,
    maxRequestBytes: env.MAX_REQUEST_BYTES,
  };
}

let cachedConfig: AppConfig | undefined;

/** Returns the validated configuration, parsing it on first use. */
export function getConfig(): AppConfig {
  if (!cachedConfig) {
    cachedConfig = parseConfig(process.env);
  }
  return cachedConfig;
}

/** Test helper: clear the cache after mutating `process.env`. */
export function resetConfigCache(): void {
  cachedConfig = undefined;
}
