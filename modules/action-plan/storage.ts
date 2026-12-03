import {
  ACTION_PLAN_DISCLAIMER,
  ACTION_PLAN_MAX_ACTIONS,
  ACTION_PLAN_TITLE,
  actionPlanSchema,
  type ActionPlan,
} from "@/schemas/action-plan.schema";

/**
 * Reads the Action Plan kept in this tab's sessionStorage.
 *
 * New plans are validated directly. Plans written before the API.md contract
 * change are migrated in memory; anything else is rejected so the page can show
 * a friendly message instead of rendering a broken plan.
 */

export const ACTION_PLAN_STORAGE_KEY = "temara_plan";

export type StoredPlanResult =
  | { status: "empty" }
  | { status: "valid"; plan: ActionPlan; migrated: boolean }
  | { status: "invalid" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function legacyProfessionalSupport(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!isRecord(value)) return null;

  const suggestion = stringValue(value.suggestion).trim();
  const reason = stringValue(value.reason).trim();
  const combined = [suggestion, reason].filter(Boolean).join(" ");
  return combined || null;
}

/** Converts the pre-Fase-6 `priorities` plan into the API.md §7 shape. */
function migrateLegacyPlan(value: unknown): ActionPlan | null {
  if (!isRecord(value)) return null;

  const priorities = Array.isArray(value.priorities) ? value.priorities : null;
  if (!priorities) return null;

  const actions = priorities
    .slice(0, ACTION_PLAN_MAX_ACTIONS)
    .map((priority) => {
      if (!isRecord(priority)) return null;

      const title = stringValue(priority.title).trim();
      const why = stringValue(priority.why).trim();
      const steps = stringArray(priority.steps)
        .map((step) => step.trim())
        .filter(Boolean);
      const description = [why, ...steps].filter(Boolean).join(" ");
      if (!title || !description) return null;

      return { title, description };
    })
    .filter((action): action is { title: string; description: string } =>
      Boolean(action)
    );

  if (actions.length === 0) return null;

  const candidate = {
    title: ACTION_PLAN_TITLE,
    summary: stringValue(value.summary).trim(),
    possibleFactors: stringArray(value.possibleContributors),
    strengths: stringArray(value.strengthsAndSupports),
    actions,
    selfCare: [],
    reflectionQuestions: stringArray(value.reflectionPrompts),
    professionalSupport: legacyProfessionalSupport(value.professionalSupport),
    disclaimer: stringValue(value.disclaimer).trim() || ACTION_PLAN_DISCLAIMER,
  };

  const parsed = actionPlanSchema.safeParse(candidate);
  return parsed.success ? parsed.data : null;
}

export function parseStoredPlan(raw: string | null): StoredPlanResult {
  if (!raw) return { status: "empty" };

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { status: "invalid" };
  }

  const direct = actionPlanSchema.safeParse(value);
  if (direct.success) {
    return { status: "valid", plan: direct.data, migrated: false };
  }

  const migrated = migrateLegacyPlan(value);
  if (migrated) {
    return { status: "valid", plan: migrated, migrated: true };
  }

  return { status: "invalid" };
}
