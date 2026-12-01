import { z } from "zod";

/**
 * Runtime schema for the Personalized Action Plan (API.md).
 *
 * The server validates every generated plan against this schema before it is
 * returned. Plans are never persisted.
 */

export const ACTION_PLAN_CATEGORIES = [
  "EMOTIONAL_AWARENESS",
  "STRESS_MANAGEMENT",
  "DAILY_HABITS",
  "SOCIAL_SUPPORT",
  "PROFESSIONAL_SUPPORT",
] as const;

export const prioritySchema = z.object({
  title: z.string().min(1).max(160),
  why: z.string().min(1).max(400),
  steps: z.array(z.string().min(1).max(240)).min(1).max(3),
  category: z.enum(ACTION_PLAN_CATEGORIES).optional(),
});

export const actionPlanSchema = z.object({
  summary: z.string().min(1).max(600),
  possibleContributors: z.array(z.string().min(1).max(240)).max(5),
  strengthsAndSupports: z.array(z.string().min(1).max(240)).max(5),
  priorities: z.array(prioritySchema).max(3),
  reflectionPrompts: z.array(z.string().min(1).max(240)).max(3),
  professionalSupport: z
    .object({
      suggestion: z.string().min(1).max(240),
      reason: z.string().min(1).max(400),
    })
    .nullable(),
  disclaimer: z.string().min(1).max(300),
});

export const actionPlanRequestSchema = z.object({
  generate: z.boolean().optional(),
});

export type ActionPlan = z.infer<typeof actionPlanSchema>;
export type ActionPlanPriority = z.infer<typeof prioritySchema>;

export const ACTION_PLAN_DISCLAIMER =
  "Ini adalah saran umum, bukan diagnosis atau pengganti bantuan profesional.";
