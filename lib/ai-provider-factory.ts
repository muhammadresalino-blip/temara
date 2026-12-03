/**
 * Compatibility entry point for the legacy provider factory.
 *
 * New code should use `ai/orchestrator.ts` and `ai/registry.ts`. This wrapper
 * keeps `callProviderWithConfig()` working while routes migrate.
 */

import type { AIMessage, AIMessageRole } from "@/ai/contracts";
import { createProviderRegistry } from "@/ai/registry";
import type { AiProviderName } from "@/ai/provider-config";

export { SAFE_SYSTEM_PROMPT } from "@/ai/prompts";

export type ChatMessage = { role: string; content: string };

export interface AIProviderResult {
  success: boolean;
  data: string;
  provider: AiProviderName;
  model: string;
}

function normalizeRole(role: string): AIMessageRole {
  if (role === "system" || role === "assistant") return role;
  return "user";
}

function toAIMessages(messages: ChatMessage[]): AIMessage[] {
  return messages.map((message) => ({
    role: normalizeRole(message.role),
    content: message.content,
  }));
}

/** Panggil provider tertentu dan kembalikan teks yang sudah dinormalisasi. */
export async function callProviderWithConfig(
  provider: AiProviderName,
  messages: ChatMessage[]
): Promise<string> {
  const registry = createProviderRegistry({ providerNames: [provider] });
  const adapter = registry.get(provider);
  const response = await adapter.generateResponse({
    messages: toAIMessages(messages),
  });
  return response.content;
}
