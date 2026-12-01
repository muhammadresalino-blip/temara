/**
 * AI Provider Factory
 * 
 * Abstraksi untuk memanggil provider AI manapun dengan cara yang seragam.
 * 
 * Cara menambah provider baru:
 * 1. Tambahkan config di lib/ai-provider-config.ts
 * 2. Tambahkan case di callProviderWithConfig() di file ini
 * 3. Implementasi fungsi provider spesifik
 * 4. Test safety dengan output provider tersebut
 * 
 * Per Security.md: API key hanya server-side, tidak pernah ke browser/Log.
 * Per Architecture.md: provider timeout, bounded retry, circuit breaker.
 */

import type { AIProvider, AIProviderConfig } from "./ai-provider-config";
import { getProviderConfig } from "./ai-provider-config";

export type ChatMessage = { role: string; content: string };

export interface AIProviderResult {
  success: boolean;
  data: string;
  provider: AIProvider;
  model: string;
}

/**
 * System prompt yang aman untuk semua provider.
 * Mendefinisikan boundaries AI sebagai support awal, bukan klinisi.
 */
export const SAFE_SYSTEM_PROMPT = [
  "Anda adalah asisten dukungan emosional anonim untuk platform kesehatan mental.",
  "Anda memberi dukungan awal berbasis empati, BUKAN diagnosis, terapi, atau resep.",
  "Jangan pernah: mendiagnosis kondisi, meresepkan obat, memberi instruksi menyakiti diri,",
  "atau mengklaim kepastian tentang kondisi pengguna.",
  "Gunakan bahasa Indonesia yang sederhana, hangat, dan tidak menghakimi.",
  "Jika pengguna menunjukkan tanda bahaya langsung, arahkan ke bantuan darurat/profesional.",
  "Jawab dengan ringkas (maksimal ~150 kata) dan tanyakan klarifikasi hanya bila perlu.",
].join(" ");

// ============================================================
// Provider call handlers
// ============================================================

/**
 * Mock provider - untuk development/testing.
 * Tidak memerlukan API key.
 */
function callMockProvider(messages: ChatMessage[]): string {
  const last = messages[messages.length - 1]?.content?.toLowerCase() || "";

  if (last.includes("stres") || last.includes("stress")) {
    return "Saya mengerti bahwa Anda merasa stres. Itu hal yang wajar. Coba napas dalam-dalam sebentar, lalu pecah tugas besar menjadi langkah-langkah kecil yang bisa dilakukan hari ini.";
  }
  if (last.includes("tidur") || last.includes("insomnia")) {
    return "Terima kasih sudah menceritakannya. Pola tidur yang konsisten sering membantu. Coba tetapkan jam tidur dan bangun yang sama setiap hari, dan kurangi layar sebelum tidur.";
  }
  if (last.includes("cemas") || last.includes("anxious") || last.includes("khawatir")) {
    return "Perasaan cemas itu valid dan banyak orang mengalaminya. Coba teknik grounding: sebutkan 5 hal yang bisa Anda lihat, 4 yang bisa disentuh, 3 yang bisa didengar. Bagaimana perasaan Anda sekarang?";
  }
  return "Terima kasih sudah berbagi. Saya mendengarkan, dan perasaan Anda itu berarti. Boleh ceritakan lebih lanjut apa yang sedang Anda hadapi?";
}

/**
 * OpenAI provider call.
 * PERHATIAN: Ini adalah referensi. Aktifkan setelah Milestone 0 (review DPA).
 */
async function callOpenAIProvider(
  messages: ChatMessage[],
  config: AIProviderConfig
): Promise<string> {
  const apiKey = process.env.AI_PROVIDER_KEY;
  if (!apiKey) {
    throw new Error("AI provider key tidak dikonfigurasi (server-side).");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);

  try {
    const response = await fetch(config.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: config.maxTokens,
        messages: [{ role: "system", content: SAFE_SYSTEM_PROMPT }, ...messages],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`OpenAI error: ${response.status}`);
    }

    const data = await response.json();
    return data?.choices?.[0]?.message?.content || "";
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Anthropic provider call.
 * PERHATIAN: Ini adalah referensi. Aktifkan setelah Milestone 0 (review DPA).
 */
async function callAnthropicProvider(
  messages: ChatMessage[],
  config: AIProviderConfig
): Promise<string> {
  const apiKey = process.env.AI_PROVIDER_KEY;
  if (!apiKey) {
    throw new Error("AI provider key tidak dikonfigurasi (server-side).");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);

  try {
    const response = await fetch(config.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: config.maxTokens,
        system: SAFE_SYSTEM_PROMPT,
        messages: messages.filter((m) => m.role !== "system"),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Anthropic error: ${response.status}`);
    }

    const data = await response.json();
    return data?.content?.[0]?.text || "";
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * 9router provider call (OpenAI-compatible endpoint).
 * PERHATIAN: Aktifkan hanya setelah review DPA 9router (retensi, training, region).
 * Karena supportsSystemPrompt=false, system prompt digabung ke pesan user pertama.
 */
async function call9RouterProvider(
  messages: ChatMessage[],
  config: AIProviderConfig
): Promise<string> {
  const apiKey = process.env.AI_PROVIDER_KEY;
  if (!apiKey) {
    throw new Error("9router key tidak dikonfigurasi (server-side).");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);

  // Karena 9router mungkin tidak mendukung system role terpisah,
  // gabungkan system prompt ke pesan user pertama.
  const preparedMessages = messages.map((m, i) =>
    i === 0 && m.role === "user"
      ? { role: "user", content: `${SAFE_SYSTEM_PROMPT}\n\n${m.content}` }
      : m
  );

  try {
    const response = await fetch(config.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: config.maxTokens,
        messages: preparedMessages,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`9router error: ${response.status}`);
    }

    const data = await response.json();
    return data?.choices?.[0]?.message?.content || "";
  } finally {
    clearTimeout(timeout);
  }
}

// ============================================================
// Dispatcher
// ============================================================

/**
 * Panggil provider sesuai nama, dengan config yang sesuai.
 */
export async function callProviderWithConfig(
  provider: AIProvider,
  messages: ChatMessage[]
): Promise<string> {
  const config = getProviderConfig(provider);

  switch (provider) {
    case "mock":
      return callMockProvider(messages);
    case "openai":
      return callOpenAIProvider(messages, config);
    case "anthropic":
      return callAnthropicProvider(messages, config);
    case "9router":
      return call9RouterProvider(messages, config);
    default: {
      // TypeScript exhaustiveness guard
      const never = provider;
      throw new Error(`Provider tidak didukung: ${String(never)}`);
    }
  }
}