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

import { getConfig, type AiProviderName } from "@/infrastructure/config/env";

export type AIProvider = AiProviderName;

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
    model: "gpt-4o-mini",
    maxTokens: 1000,
    timeoutMs: 30000,
    endpoint: "https://api.openai.com/v1/chat/completions",
    supportsSystemPrompt: true,
  },
  anthropic: {
    name: "anthropic",
    model: "claude-3-5-sonnet-20240620",
    maxTokens: 1000,
    timeoutMs: 30000,
    endpoint: "https://api.anthropic.com/v1/messages",
    supportsSystemPrompt: true,
  },
  "9router": {
    name: "9router",
    model: "nemotron-3.5-lightning-free",
    maxTokens: 1000,
    timeoutMs: 30000,
    endpoint: "https://api.9router.ai/v1/chat/completions",
    supportsSystemPrompt: false,
  },
};

/**
 * Dapatkan provider aktif dari konfigurasi server.
 * AI_PROVIDER dan API key selalu server-side only.
 */
export function getActiveProvider(): AIProvider {
  return getConfig().aiProvider;
}

/**
 * API key yang sudah diresolusi: AI_API_KEY, lalu alias AI_PROVIDER_KEY.
 * Jangan pernah mengirim nilai ini ke browser atau log.
 */
export function getProviderApiKey(): string | undefined {
  return getConfig().aiApiKey;
}

/**
 * Dapatkan konfigurasi provider berdasarkan nama, dengan nilai runtime dari
 * environment (model, timeout, token output, endpoint 9router).
 */
export function getProviderConfig(provider: AIProvider): AIProviderConfig {
  const config = PROVIDER_CONFIGS[provider];
  if (!config) {
    throw new Error(`Provider "${provider}" tidak terkonfigurasi.`);
  }

  const runtime = getConfig();

  return {
    ...config,
    model: runtime.aiModel ?? config.model,
    maxTokens: runtime.aiMaxOutputTokens,
    timeoutMs:
      provider === "mock" ? config.timeoutMs : runtime.aiTimeoutMs,
    endpoint:
      provider === "9router" && runtime.nineRouterEndpoint
        ? runtime.nineRouterEndpoint
        : config.endpoint,
  };
}