import { AIProviderError, type AIProvider } from "./contracts";
import {
  AVAILABLE_PROVIDERS,
  getProviderApiKey,
  getProviderConfig,
  type AiProviderName,
} from "./provider-config";
import type { FetchLike } from "./providers/http";
import { MockAIProvider } from "./providers/mock";
import { OpenAIProvider } from "./providers/openai";
import { AnthropicProvider } from "./providers/anthropic";
import { NineRouterProvider } from "./providers/nine-router";
import { SayaSendiriProvider } from "./providers/saya-sendiri";

/**
 * Name-to-adapter registry (Architecture.md §6). Business logic asks for a
 * provider by name; it never branches on vendor specifics.
 */
export class ProviderRegistry {
  private readonly providers = new Map<string, AIProvider>();

  register(provider: AIProvider): void {
    this.providers.set(provider.name, provider);
  }

  get(name: string): AIProvider {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new AIProviderError("PROVIDER_NOT_FOUND", name);
    }
    return provider;
  }

  has(name: string): boolean {
    return this.providers.has(name);
  }

  names(): string[] {
    return [...this.providers.keys()];
  }
}

export interface CreateRegistryOptions {
  apiKey?: string;
  fetchImpl?: FetchLike;
  providerNames?: AiProviderName[];
}

/**
 * Builds adapters for the requested providers. Construction is side-effect
 * free: no network calls and no key validation until a request is made.
 */
export function createProviderRegistry(
  options: CreateRegistryOptions = {}
): ProviderRegistry {
  const apiKey = options.apiKey ?? getProviderApiKey();
  const names = options.providerNames ?? AVAILABLE_PROVIDERS;
  const registry = new ProviderRegistry();

  for (const name of names) {
    const config = getProviderConfig(name);

    switch (name) {
      case "mock":
        registry.register(new MockAIProvider());
        break;
      case "openai":
        registry.register(
          new OpenAIProvider({ config, apiKey, fetchImpl: options.fetchImpl })
        );
        break;
      case "anthropic":
        registry.register(
          new AnthropicProvider({ config, apiKey, fetchImpl: options.fetchImpl })
        );
        break;
      case "9router":
        registry.register(
          new NineRouterProvider({
            config,
            apiKey,
            fetchImpl: options.fetchImpl,
          })
        );
        break;
      case "saya-sendiri":
        registry.register(new SayaSendiriProvider());
        break;
      default: {
        const never: never = name;
        throw new AIProviderError("PROVIDER_NOT_FOUND", String(never));
      }
    }
  }

  return registry;
}
