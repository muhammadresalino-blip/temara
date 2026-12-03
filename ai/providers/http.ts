import { AIProviderError } from "../contracts";

export type FetchLike = typeof fetch;

export interface ProviderHttpOptions {
  provider: string;
  apiKey: string | undefined;
  timeoutMs: number;
  fetchImpl?: FetchLike;
}

/**
 * POSTs JSON with a hard timeout and normalises transport failures.
 *
 * Error messages contain only the provider name and code; request headers,
 * prompts, response bodies, and keys are never included.
 */
export async function postProviderJson(
  options: ProviderHttpOptions,
  url: string,
  headers: Record<string, string>,
  body: unknown
): Promise<unknown> {
  if (!options.apiKey) {
    throw new AIProviderError("MISSING_API_KEY", options.provider);
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    if (controller.signal.aborted) {
      throw new AIProviderError("TIMEOUT", options.provider, {
        retryable: true,
      });
    }
    throw new AIProviderError("NETWORK_ERROR", options.provider, {
      retryable: true,
    });
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const retryable = response.status === 429 || response.status >= 500;
    throw new AIProviderError("HTTP_ERROR", options.provider, {
      retryable,
      status: response.status,
    });
  }

  try {
    return await response.json();
  } catch {
    throw new AIProviderError("INVALID_RESPONSE", options.provider);
  }
}
