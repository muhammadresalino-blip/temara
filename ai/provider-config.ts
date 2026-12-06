import { getConfig, type AiProviderName } from "@/infrastructure/config/env";

/**
 * Provider configuration (Architecture.md §7).
 *
 * Values come from the validated environment; nothing here is sent to the
 * browser. Adapters receive an immutable snapshot.
 */

export type { AiProviderName };

export interface AIProviderConfig {
  name: AiProviderName;
  model: string;
  maxTokens: number;
  timeoutMs: number;
  endpoint: string;
  supportsSystemPrompt: boolean;
}

export const DEFAULT_PROVIDER: AiProviderName = "mock";

export const AVAILABLE_PROVIDERS: AiProviderName[] = [
  "mock",
  "openai",
  "anthropic",
  "9router",
  "saya-sendiri",
];

const PROVIDER_CONFIGS: Record<AiProviderName, AIProviderConfig> = {
  mock: {
    name: "mock",
    model: "mock-model",
    maxTokens: 1000,
    timeoutMs: 5000,
    endpoint: "internal://mock",
    supportsSystemPrompt: true,
  },
  openai: {
    name: "openai",
    model: "gpt-4o-mini",
    maxTokens: 1000,
    timeoutMs: 30_000,
    endpoint: "https://api.openai.com/v1/chat/completions",
    supportsSystemPrompt: true,
  },
  anthropic: {
    name: "anthropic",
    model: "claude-3-5-sonnet-20240620",
    maxTokens: 1000,
    timeoutMs: 30_000,
    endpoint: "https://api.anthropic.com/v1/messages",
    supportsSystemPrompt: true,
  },
  "9router": {
    name: "9router",
    model: "nemotron-3.5-lightning-free",
    maxTokens: 1000,
    timeoutMs: 30_000,
    endpoint: "https://api.9router.ai/v1/chat/completions",
    supportsSystemPrompt: false,
  },
  "saya-sendiri": {
    name: "saya-sendiri",
    model: "saya-sendiri-local",
    maxTokens: 1000,
    timeoutMs: 5000,
    endpoint: "internal://saya-sendiri",
    supportsSystemPrompt: true,
  },
};

/** Provider aktif, dipilih di server. */
export function getActiveProvider(): AiProviderName {
  return getConfig().aiProvider;
}

/** True whenever the configured provider is the built-in mock. */
export function isDemoMode(): boolean {
  return getActiveProvider() === "mock";
}

/** API key yang sudah diresolusi (AI_API_KEY, lalu alias AI_PROVIDER_KEY). */
export function getProviderApiKey(): string | undefined {
  return getConfig().aiApiKey;
}

/** Konfigurasi runtime untuk satu provider. */
export function getProviderConfig(
  provider: AiProviderName
): AIProviderConfig {
  const base = PROVIDER_CONFIGS[provider];
  if (!base) {
    throw new Error(`Provider "${provider}" tidak terkonfigurasi.`);
  }

  const runtime = getConfig();

  return {
    ...base,
    model: runtime.aiModel ?? base.model,
    maxTokens: runtime.aiMaxOutputTokens,
    timeoutMs: provider === "mock" ? base.timeoutMs : runtime.aiTimeoutMs,
    endpoint:
      provider === "9router" && runtime.nineRouterEndpoint
        ? runtime.nineRouterEndpoint
        : base.endpoint,
  };
}