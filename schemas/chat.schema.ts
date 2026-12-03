import { z } from "zod";
import { getConfig } from "@/infrastructure/config/env";

/**
 * Runtime schema for chat input (API.md).
 * The maximum comes from MAX_MESSAGE_CHARS in the validated environment.
 */

export function createChatRequestSchema(
  maxChars: number = getConfig().maxMessageChars
) {
  return z.object({
    message: z.string().trim().min(1).max(maxChars),
  });
}

export const chatRequestSchema = createChatRequestSchema();

export const sessionRequestSchema = z.object({
  privacyNoticeAccepted: z.literal(true),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type SessionRequest = z.infer<typeof sessionRequestSchema>;
