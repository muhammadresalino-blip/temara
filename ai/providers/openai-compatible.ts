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

interface OpenAICompatibleOptions {
  config: AIProviderConfig;
  apiKey: string | undefined;
  fetchImpl?: FetchLike;
}

interface OpenAICompatiblePayload {
  choices?: Array<{
    message?: { content?: unknown };
    finish_reason?: unknown;
  }>;
  usage?: {
    prompt_tokens?: unknown;
    completion_tokens?: unknown;
  };
}

function readNumber(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

/**
 * OpenAI-compatible chat completions adapter. Used by OpenAI and 9router.
 * The vendor payload is normalised into `AIResponse` here and nowhere else.
 */
export class OpenAICompatibleProvider implements AIProvider {
  readonly name: string;
  private readonly options: OpenAICompatibleOptions;
  private readonly mergeSystemIntoFirstUser: boolean;

  constructor(
    name: string,
    options: OpenAICompatibleOptions,
    mergeSystemIntoFirstUser: boolean
  ) {
    this.name = name;
    this.options = options;
    this.mergeSystemIntoFirstUser = mergeSystemIntoFirstUser;
  }

  async generateResponse(request: AIRequest): Promise<AIResponse> {
    const { config, apiKey, fetchImpl } = this.options;
    const systemPrompt = request.systemPrompt ?? SAFE_SYSTEM_PROMPT;

    const messages = request.messages.map((message) => ({
      role: message.role,
      content: message.content,
    }));

    const prepared = this.mergeSystemIntoFirstUser
      ? messages.map((message, index) =>
          index === 0 && message.role === "user"
            ? {
                role: "user",
                content: `${systemPrompt}\n\n${message.content}`,
              }
            : message
        )
      : [{ role: "system", content: systemPrompt }, ...messages];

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
        Authorization: `Bearer ${apiKey ?? ""}`,
      },
      {
        model: config.model,
        max_tokens: request.maxTokens ?? config.maxTokens,
        messages: prepared,
      }
    )) as OpenAICompatiblePayload;

    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      throw new AIProviderError("INVALID_RESPONSE", this.name);
    }

    const usage: AIUsage = {
      inputTokens: readNumber(data.usage?.prompt_tokens),
      outputTokens: readNumber(data.usage?.completion_tokens),
    };

    return {
      content: content.trim(),
      finishReason:
        typeof data.choices?.[0]?.finish_reason === "string"
          ? data.choices[0].finish_reason
          : undefined,
      usage,
    };
  }

  /**
   * Configuration probe only. It must not call the provider on every health
   * check (Architecture.md §14).
   */
  async healthCheck(): Promise<boolean> {
    return Boolean(this.options.apiKey);
  }
}
