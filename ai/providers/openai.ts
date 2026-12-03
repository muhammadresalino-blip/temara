import type { AIProvider, AIRequest, AIResponse } from "../contracts";
import type { AIProviderConfig } from "../provider-config";
import { OpenAICompatibleProvider } from "./openai-compatible";
import type { FetchLike } from "./http";

export interface OpenAIProviderOptions {
  config: AIProviderConfig;
  apiKey: string | undefined;
  fetchImpl?: FetchLike;
}

export class OpenAIProvider implements AIProvider {
  readonly name = "openai";
  private readonly delegate: OpenAICompatibleProvider;

  constructor(options: OpenAIProviderOptions) {
    this.delegate = new OpenAICompatibleProvider("openai", options, false);
  }

  generateResponse(request: AIRequest): Promise<AIResponse> {
    return this.delegate.generateResponse(request);
  }

  healthCheck(): Promise<boolean> {
    return this.delegate.healthCheck();
  }
}
