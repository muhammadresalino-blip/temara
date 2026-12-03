import type { AIProvider, AIRequest, AIResponse } from "../contracts";
import type { AIProviderConfig } from "../provider-config";
import { OpenAICompatibleProvider } from "./openai-compatible";
import type { FetchLike } from "./http";

export interface NineRouterProviderOptions {
  config: AIProviderConfig;
  apiKey: string | undefined;
  fetchImpl?: FetchLike;
}

/**
 * 9router exposes an OpenAI-compatible endpoint but may not support a separate
 * system role, so the safe system prompt is merged into the first user message.
 */
export class NineRouterProvider implements AIProvider {
  readonly name = "9router";
  private readonly delegate: OpenAICompatibleProvider;

  constructor(options: NineRouterProviderOptions) {
    this.delegate = new OpenAICompatibleProvider("9router", options, true);
  }

  generateResponse(request: AIRequest): Promise<AIResponse> {
    return this.delegate.generateResponse(request);
  }

  healthCheck(): Promise<boolean> {
    return this.delegate.healthCheck();
  }
}
