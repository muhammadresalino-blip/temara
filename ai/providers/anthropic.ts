import type {
  AIProvider,
  AIRequest,
  AIResponse,
  AIUsage,
} from "../contracts";
import { AIProviderError } from "../contracts";
import { SAFE_SYSTEM_PROMPT } from "../prompts";
import type { AIProviderConfig } from "../provider-config";
import { postProviderJson, type FetchLike } from "./http";

export interface AnthropicProviderOptions {
  config: AIProviderConfig;
  apiKey: string | undefined;
  fetchImpl?: FetchLike;
}

interface AnthropicPayload {
  content?: Array<{ type?: string; text?: unknown }>;
  stop_reason?: unknown;
  usage?: {
    input_tokens?: unknown;
    output_tokens?: unknown;
  };
}

function readNumber(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

export class AnthropicProvider implements AIProvider {
  readonly name = "anthropic";
  private readonly options: AnthropicProviderOptions;

  constructor(options: AnthropicProviderOptions) {
    this.options = options;
  }

  async generateResponse(request: AIRequest): Promise<AIResponse> {
    const { config, apiKey, fetchImpl } = this.options;

    const messages = request.messages
      .filter((message) => message.role !== "system")
      .map((message) => ({ role: message.role, content: message.content }));

    const data = (await postProviderJson(
      {
        provider: this.name,
        apiKey,
        timeoutMs: request.timeoutMs ?? config.timeoutMs,
        fetchImpl,
      },
      config.endpoint,
      {
        "Content-Type": "application/json",
        "x-api-key": apiKey ?? "",
        "anthropic-version": "2023-06-01",
      },
      {
        model: config.model,
        max_tokens: request.maxTokens ?? config.maxTokens,
        system: request.systemPrompt ?? SAFE_SYSTEM_PROMPT,
        messages,
      }
    )) as AnthropicPayload;

    const content = (data.content ?? [])
      .filter((block) => block.type === "text" && typeof block.text === "string")
      .map((block) => block.text as string)
      .join("")
      .trim();

    if (!content) {
      throw new AIProviderError("INVALID_RESPONSE", this.name);
    }

    const usage: AIUsage = {
      inputTokens: readNumber(data.usage?.input_tokens),
      outputTokens: readNumber(data.usage?.output_tokens),
    };

    return {
      content,
      finishReason:
        typeof data.stop_reason === "string" ? data.stop_reason : undefined,
      usage,
    };
  }

  async healthCheck(): Promise<boolean> {
    return Boolean(this.options.apiKey);
  }
}
