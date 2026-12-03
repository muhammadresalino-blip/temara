import { z } from "zod";

/**
 * Runtime schema for the Personalized Action Plan (API.md §7).
 *
 * The server validates every generated plan against this schema before it is
 * returned. Plans are never persisted.
 */

export const ACTION_PLAN_MAX_ACTIONS = 3;

const shortText = z.string().min(1).max(240);

export const actionItemSchema = z.object({
  title: z.string().min(1).max(160),
  description: z.string().min(1).max(600),
});

export const actionPlanSchema = z.object({
  title: z.string().min(1).max(120),
  summary: z.string().min(1).max(600),
  possibleFactors: z.array(shortText).max(5),
  strengths: z.array(shortText).max(5),
  actions: z.array(actionItemSchema).min(1).max(ACTION_PLAN_MAX_ACTIONS),
  selfCare: z.array(shortText).max(5),
  reflectionQuestions: z.array(shortText).max(3),
  professionalSupport: z.string().min(1).max(400).nullable(),
  disclaimer: z.string().min(1).max(300),
});

export const actionPlanRequestSchema = z.object({
  intent: z.literal("generate"),
});

/** Legacy `/api/action-plan` request shape kept while the alias exists. */
export const legacyActionPlanRequestSchema = z
  .object({ generate: z.boolean().optional() })
  .optional();

export type ActionPlan = z.infer<typeof actionPlanSchema>;
export type ActionPlanAction = z.infer<typeof actionItemSchema>;

export const ACTION_PLAN_TITLE = "Rencana Langkah Awal";
export const ACTION_PLAN_DISCLAIMER =
  "Ini bukan diagnosis atau pengganti bantuan profesional.";
