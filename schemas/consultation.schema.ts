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
    /**
     * Accepted for contract compatibility (spec §24). Safety-critical copy is
     * Indonesian-only in this release, so the value is validated but never
     * used to pretend a translated consultation exists.
     */
    locale: z
      .string()
      .trim()
      .max(20)
      .regex(/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/, {
        message: "Format locale tidak valid",
      })
      .default("id-ID"),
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
