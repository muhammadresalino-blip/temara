import { describe, expect, it, vi } from "vitest";
import { SAFE_SYSTEM_PROMPT } from "@/ai/prompts";
import type { AIProviderConfig } from "@/ai/provider-config";
import { MockAIProvider } from "@/ai/providers/mock";
import { OpenAIProvider } from "@/ai/providers/openai";
import { AnthropicProvider } from "@/ai/providers/anthropic";
import { NineRouterProvider } from "@/ai/providers/nine-router";

function configFor(name: AIProviderConfig["name"]): AIProviderConfig {
  return {
    name,
    model: "test-model",
    maxTokens: 100,
    timeoutMs: 1000,
    endpoint: "https://provider.invalid/v1",
    supportsSystemPrompt: true,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

type FetchMock = ReturnType<typeof vi.fn>;

function requestInit(fetchImpl: FetchMock, index = 0): RequestInit {
  return fetchImpl.mock.calls[index]?.[1] as RequestInit;
}

function requestBody(fetchImpl: FetchMock): Record<string, unknown> {
  return JSON.parse(String(requestInit(fetchImpl).body)) as Record<
    string,
    unknown
  >;
}

describe("MockAIProvider", () => {
  it("returns deterministic supportive text without a key", async () => {
    const provider = new MockAIProvider();

    const response = await provider.generateResponse({
      messages: [{ role: "user", content: "aku sedang stres" }],
    });

    expect(response.content).toContain("stres");
    expect(response.finishReason).toBe("stop");
    expect(await provider.healthCheck()).toBe(true);
  });
});

describe("OpenAIProvider", () => {
  it("normalizes content, finish reason, and usage", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        choices: [
          {
            message: { content: "  Halo, saya mendengarkan.  " },
            finish_reason: "stop",
          },
        ],
        usage: { prompt_tokens: 12, completion_tokens: 7 },
      })
    );

    const provider = new OpenAIProvider({
      config: configFor("openai"),
      apiKey: "secret-key",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const response = await provider.generateResponse({
      messages: [{ role: "user", content: "halo" }],
    });

    expect(response).toEqual({
      content: "Halo, saya mendengarkan.",
      finishReason: "stop",
      usage: { inputTokens: 12, outputTokens: 7 },
    });

    const init = requestInit(fetchImpl);
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer secret-key"
    );
    expect(String(init.body)).not.toContain("secret-key");

    const body = requestBody(fetchImpl);
    expect(body.max_tokens).toBe(100);
    const messages = body.messages as Array<{ role: string; content: string }>;
    expect(messages[0]).toEqual({
      role: "system",
      content: SAFE_SYSTEM_PROMPT,
    });
  });

  it("honours a stage-specific system prompt without dropping safety", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        choices: [{ message: { content: "Baik." }, finish_reason: "stop" }],
      })
    );

    const provider = new OpenAIProvider({
      config: configFor("openai"),
      apiKey: "secret-key",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await provider.generateResponse({
      messages: [{ role: "user", content: "halo" }],
      systemPrompt: `${SAFE_SYSTEM_PROMPT}\n\nTahap: understanding.`,
    });

    const body = requestBody(fetchImpl);
    const messages = body.messages as Array<{ role: string; content: string }>;
    expect(messages[0]?.content).toContain(SAFE_SYSTEM_PROMPT);
    expect(messages[0]?.content).toContain("Tahap: understanding.");
  });

  it("does not call the network without a key", async () => {
    const fetchImpl = vi.fn();
    const provider = new OpenAIProvider({
      config: configFor("openai"),
      apiKey: undefined,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(
      provider.generateResponse({
        messages: [{ role: "user", content: "halo" }],
      })
    ).rejects.toMatchObject({ code: "MISSING_API_KEY" });

    expect(fetchImpl).not.toHaveBeenCalled();
    expect(await provider.healthCheck()).toBe(false);
  });

  it("marks 5xx and 429 errors as retryable and 4xx as final", async () => {
    const serverError = vi.fn(async () => jsonResponse({}, 503));
    const clientError = vi.fn(async () => jsonResponse({}, 401));

    const providerWithServerError = new OpenAIProvider({
      config: configFor("openai"),
      apiKey: "key",
      fetchImpl: serverError as unknown as typeof fetch,
    });
    await expect(
      providerWithServerError.generateResponse({
        messages: [{ role: "user", content: "halo" }],
      })
    ).rejects.toMatchObject({
      code: "HTTP_ERROR",
      retryable: true,
      status: 503,
    });

    const providerWithClientError = new OpenAIProvider({
      config: configFor("openai"),
      apiKey: "key",
      fetchImpl: clientError as unknown as typeof fetch,
    });
    await expect(
      providerWithClientError.generateResponse({
        messages: [{ role: "user", content: "halo" }],
      })
    ).rejects.toMatchObject({
      code: "HTTP_ERROR",
      retryable: false,
      status: 401,
    });
  });

  it("rejects empty content and malformed JSON", async () => {
    const empty = new OpenAIProvider({
      config: configFor("openai"),
      apiKey: "key",
      fetchImpl: vi.fn(async () =>
        jsonResponse({ choices: [{ message: { content: "   " } }] })
      ) as unknown as typeof fetch,
    });
    await expect(
      empty.generateResponse({
        messages: [{ role: "user", content: "halo" }],
      })
    ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });

    const malformed = new OpenAIProvider({
      config: configFor("openai"),
      apiKey: "key",
      fetchImpl: vi.fn(
        async () => new Response("not-json", { status: 200 })
      ) as unknown as typeof fetch,
    });
    await expect(
      malformed.generateResponse({
        messages: [{ role: "user", content: "halo" }],
      })
    ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });

  it("aborts and reports a timeout", async () => {
    const fetchImpl = vi.fn(
      (_url: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        })
    );

    const provider = new OpenAIProvider({
      config: { ...configFor("openai"), timeoutMs: 5 },
      apiKey: "key",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(
      provider.generateResponse({
        messages: [{ role: "user", content: "halo" }],
      })
    ).rejects.toMatchObject({ code: "TIMEOUT", retryable: true });
  });
});

describe("AnthropicProvider", () => {
  it("joins text blocks and normalizes usage", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        content: [
          { type: "text", text: "Bagian satu. " },
          { type: "text", text: "Bagian dua." },
        ],
        stop_reason: "end_turn",
        usage: { input_tokens: 5, output_tokens: 9 },
      })
    );

    const provider = new AnthropicProvider({
      config: configFor("anthropic"),
      apiKey: "anthropic-key",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const response = await provider.generateResponse({
      messages: [
        { role: "user", content: "halo" },
        { role: "assistant", content: "hai" },
        { role: "user", content: "lanjut" },
      ],
    });

    expect(response).toEqual({
      content: "Bagian satu. Bagian dua.",
      finishReason: "end_turn",
      usage: { inputTokens: 5, outputTokens: 9 },
    });

    const body = requestBody(fetchImpl);
    expect(body.system).toBe(SAFE_SYSTEM_PROMPT);
    const messages = body.messages as Array<{ role: string }>;
    expect(messages.every((message) => message.role !== "system")).toBe(true);
    expect((requestInit(fetchImpl).headers as Record<string, string>)["x-api-key"]).toBe(
      "anthropic-key"
    );
  });
});

describe("NineRouterProvider", () => {
  it("merges the system prompt into the first user message", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        choices: [{ message: { content: "Baik." }, finish_reason: "stop" }],
      })
    );

    const provider = new NineRouterProvider({
      config: configFor("9router"),
      apiKey: "router-key",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await provider.generateResponse({
      messages: [{ role: "user", content: "halo" }],
    });

    const body = requestBody(fetchImpl);
    const messages = body.messages as Array<{
      role: string;
      content: string;
    }>;
    expect(messages).toHaveLength(1);
    expect(messages[0]?.role).toBe("user");
    expect(messages[0]?.content).toContain(SAFE_SYSTEM_PROMPT);
    expect(messages[0]?.content).toContain("halo");
  });
});
