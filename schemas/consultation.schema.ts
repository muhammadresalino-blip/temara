import { z } from "zod";
import { getConfig } from "@/infrastructure/config/env";

/**
 * Runtime schemas for the v1 consultation endpoints (API.md §5-6).
 */

export function createConsultationMessageSchema(
  maxChars: number = getConfig().maxMessageChars
) {
  return z.object({
    message: z.string().trim().min(1).max(maxChars),
    locale: z.string().max(20).optional(),
  });
}

export const consultationMessageSchema = createConsultationMessageSchema();

export const consultationContinueSchema = z.object({
  intent: z.literal("continue"),
});

export type ConsultationMessageRequest = z.infer<
  typeof consultationMessageSchema
>;
export type ConsultationContinueRequest = z.infer<
  typeof consultationContinueSchema
>;
