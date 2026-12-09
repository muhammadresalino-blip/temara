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

/**
 * Default produksi: provider in-house. Tidak butuh API key, tidak menghubungi
 * jaringan, dan tidak mengirim data pengguna ke pihak ketiga. Provider luar
 * tetap harus dipilih eksplisit lewat `AI_PROVIDER` setelah review DPA (D8).
 */
export const DEFAULT_PROVIDER: AiProviderName = "saya-sendiri";

export const AVAILABLE_PROVIDERS: AiProviderName[] = [
  "mock",
  "openai",
  "anthropic",
  "9router",
  "saya-sendiri",
];

/**
 * Provider yang berjalan dari aturan tetap, bukan model bahasa generatif.
 * UI wajib memberi label yang jujur untuk provider ini.
 */
export const RULE_BASED_PROVIDERS: readonly AiProviderName[] = [
  "mock",
  "saya-sendiri",
];

export function isRuleBasedProvider(
  provider: AiProviderName = getActiveProvider()
): boolean {
  return RULE_BASED_PROVIDERS.includes(provider);
}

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

/** True whenever the active provider is rule-based, not generative. */
export function isRuleBasedMode(): boolean {
  return isRuleBasedProvider();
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