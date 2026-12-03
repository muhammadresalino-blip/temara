import {
  AIProviderError,
  type AIRequest,
  type AIResponse,
  type AIProvider,
} from "../contracts";

/**
 * Development/test provider. No API key, no network, deterministic output.
 * It must stay available when every real provider is disabled.
 */
export class MockAIProvider implements AIProvider {
  readonly name = "mock";

  async generateResponse(request: AIRequest): Promise<AIResponse> {
    const last =
      request.messages[request.messages.length - 1]?.content?.toLowerCase() ??
      "";

    let content: string;
    if (last.includes("stres") || last.includes("stress")) {
      content =
        "Saya mengerti bahwa Anda merasa stres. Itu hal yang wajar. Coba napas dalam-dalam sebentar, lalu pecah tugas besar menjadi langkah-langkah kecil yang bisa dilakukan hari ini.";
    } else if (last.includes("tidur") || last.includes("insomnia")) {
      content =
        "Terima kasih sudah menceritakannya. Pola tidur yang konsisten sering membantu. Coba tetapkan jam tidur dan bangun yang sama setiap hari, dan kurangi layar sebelum tidur.";
    } else if (
      last.includes("cemas") ||
      last.includes("anxious") ||
      last.includes("khawatir")
    ) {
      content =
        "Perasaan cemas itu valid dan banyak orang mengalaminya. Coba teknik grounding: sebutkan 5 hal yang bisa Anda lihat, 4 yang bisa disentuh, 3 yang bisa didengar. Bagaimana perasaan Anda sekarang?";
    } else {
      content =
        "Terima kasih sudah berbagi. Saya mendengarkan, dan perasaan Anda itu berarti. Boleh ceritakan lebih lanjut apa yang sedang Anda hadapi?";
    }

    return { content, finishReason: "stop" };
  }

  async healthCheck(): Promise<boolean> {
    return true;
  }
}

export function assertMockResponse(content: unknown): string {
  if (typeof content !== "string" || !content.trim()) {
    throw new AIProviderError("INVALID_RESPONSE", "mock");
  }
  return content;
}
