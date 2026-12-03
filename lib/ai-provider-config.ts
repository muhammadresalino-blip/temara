/**
 * Compatibility entry point. The implementation lives in
 * `ai/provider-config.ts`.
 */
export {
  AVAILABLE_PROVIDERS,
  DEFAULT_PROVIDER,
  getActiveProvider,
  getProviderApiKey,
  getProviderConfig,
} from "@/ai/provider-config";

export type {
  AIProviderConfig,
  AiProviderName,
} from "@/ai/provider-config";
