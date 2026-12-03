/**
 * Provider-independent AI contracts (Architecture.md §5, OpenCode.md §5).
 *
 * Business logic depends only on these types. Vendor payloads never leave the
 * adapter that implements this interface.
 */

export type AIMessageRole = "system" | "user" | "assistant";

export interface AIMessage {
  role: AIMessageRole;
  content: string;
}

export interface AIRequest {
  messages: AIMessage[];
  /**
   * Stage-specific instruction appended after the safe system prompt.
   * It may add structure (for example, ask one question) but must never
   * remove the safety rules.
   */
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

export interface AIUsage {
  inputTokens?: number;
  outputTokens?: number;
}

export interface AIResponse {
  content: string;
  finishReason?: string;
  usage?: AIUsage;
}

export interface AIProvider {
  readonly name: string;

  generateResponse(request: AIRequest): Promise<AIResponse>;

  /**
   * Reports whether the adapter is configured. Implementations must not make
   * an external network call on every probe.
   */
  healthCheck(): Promise<boolean>;
}

export type AIErrorCode =
  | "MISSING_API_KEY"
  | "TIMEOUT"
  | "HTTP_ERROR"
  | "INVALID_RESPONSE"
  | "NETWORK_ERROR"
  | "PROVIDER_NOT_FOUND"
  | "CIRCUIT_OPEN";

/**
 * Normalized provider failure. The message contains only the provider name and
 * an error code: never prompts, responses, request headers, or the API key.
 */
export class AIProviderError extends Error {
  readonly code: AIErrorCode;
  readonly provider: string;
  readonly retryable: boolean;
  readonly status?: number;

  constructor(
    code: AIErrorCode,
    provider: string,
    options: { retryable?: boolean; status?: number } = {}
  ) {
    super(`AI provider "${provider}" failed: ${code}`);
    this.name = "AIProviderError";
    this.code = code;
    this.provider = provider;
    this.retryable = options.retryable ?? false;
    this.status = options.status;
  }
}
