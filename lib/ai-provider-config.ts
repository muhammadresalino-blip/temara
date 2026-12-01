/**
 * AI Provider Configuration
 * 
 * Menyimpan konfigurasi untuk setiap provider AI yang didukung.
 * Menambah provider baru: tambahkan entry di sini + implementasi call handler
 * di ai-provider-factory.ts.
 * 
 * Per Security.md, OPENCODE.md:
 * - API key hanya di server (environment variable / secret manager)
 * - Tidak pernah dikirim ke browser, bundle, repo, atau log
 */

export type AIProvider = "mock" | "openai" | "anthropic" | "9router";

export interface AIProviderConfig {
  name: AIProvider;
  /** Model identifier di provider */
  model: string;
  /** Max tokens untuk response */
  maxTokens: number;
  /** Timeout dalam ms */
  timeoutMs: number;
  /** Base endpoint internal untuk provider (server-side only) */
  endpoint: string;
  /** Apakah provider mendukung system prompt terpisah */
  supportsSystemPrompt: boolean;
}

/** Provider default jika environment tidak di-set (development) */
export const DEFAULT_PROVIDER: AIProvider = "mock";

/** Semua provider yang tersedia untuk dipilih (non-sensitive, aman untuk publik) */
export const AVAILABLE_PROVIDERS: AIProvider[] = ["mock", "openai", "anthropic", "9router"];

/** Konfigurasi per provider */
export const PROVIDER_CONFIGS: Record<AIProvider, AIProviderConfig> = {
  mock: {
    name: "mock",
    model: "mock-model",
    maxTokens: 1000,
    timeoutMs: 5000,
    endpoint: "/api/ai/mock",
    supportsSystemPrompt: true,
  },
  openai: {
    name: "openai",
    model: process.env.AI_MODEL || "gpt-4o-mini",
    maxTokens: 1000,
    timeoutMs: 30000,
    endpoint: "https://api.openai.com/v1/chat/completions",
    supportsSystemPrompt: true,
  },
  anthropic: {
    name: "anthropic",
    model: process.env.AI_MODEL || "claude-3-5-sonnet-20240620",
    maxTokens: 1000,
    timeoutMs: 30000,
    endpoint: "https://api.anthropic.com/v1/messages",
    supportsSystemPrompt: true,
  },
  "9router": {
    name: "9router",
    model: process.env.AI_MODEL || "nemotron-3.5-lightning-free",
    maxTokens: 1000,
    timeoutMs: 30000,
    endpoint: process.env.NINE_ROUTER_ENDPOINT || "https://api.9router.ai/v1/chat/completions",
    supportsSystemPrompt: false,
  },
};

/**
 * Dapatkan provider aktif dari environment variable.
 * NEXT_PUBLIC_AI_PROVIDER hanya untuk flag non-sensitif.
 * AI_PROVIDER_KEY selalu server-side only.
 */
export function getActiveProvider(): AIProvider {
  const envProvider = process.env.AI_PROVIDER as AIProvider | undefined;
  if (envProvider && AVAILABLE_PROVIDERS.includes(envProvider)) {
    return envProvider;
  }
  return DEFAULT_PROVIDER;
}

/**
 * Dapatkan konfigurasi provider berdasarkan nama.
 */
export function getProviderConfig(provider: AIProvider): AIProviderConfig {
  const config = PROVIDER_CONFIGS[provider];
  if (!config) {
    throw new Error(`Provider "${provider}" tidak terkonfigurasi.`);
  }
  return config;
}