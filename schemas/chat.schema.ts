import { z } from "zod";

/**
 * Runtime schema for chat input (API.md).
 * Length is bounded here and again against MAX_MESSAGE_CHARS in the route.
 */

export const chatRequestSchema = z.object({
  message: z.string().trim().min(1).max(4000),
});

export const sessionRequestSchema = z.object({
  privacyNoticeAccepted: z.literal(true),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type SessionRequest = z.infer<typeof sessionRequestSchema>;
