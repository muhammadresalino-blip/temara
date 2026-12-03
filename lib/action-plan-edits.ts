import {
  ACTION_PLAN_MAX_ACTIONS,
  ACTION_PLAN_TITLE,
  type ActionPlan,
  type ActionPlanAction,
} from "@/schemas/action-plan.schema";

/**
 * Pure helpers for editing an Action Plan in the browser (PRD.md §9: the plan
 * must be editable, copyable, and downloadable).
 *
 * Everything here is local-only: the edited plan lives in this tab's
 * sessionStorage and is never sent back to the server (PRD.md §12).
 *
 * Limits mirror schemas/action-plan.schema.ts so an edited plan stays valid:
 * at most 3 actions.
 */
export const PLAN_EDIT_LIMITS = {
  maxActions: ACTION_PLAN_MAX_ACTIONS,
  title: 120,
  summary: 600,
  actionTitle: 160,
  actionDescription: 600,
  listItem: 240,
} as const;

export const FALLBACK_TITLE = ACTION_PLAN_TITLE;
export const FALLBACK_SUMMARY = "Rencana langkah kecil yang bisa dicoba.";
export const FALLBACK_ACTION_TITLE = "Langkah kecil";
export const FALLBACK_ACTION_DESCRIPTION =
  "Pilih satu hal kecil yang bisa dilakukan hari ini.";

function clamp(value: string, max: number): string {
  return value.slice(0, max);
}

function mapAction(
  plan: ActionPlan,
  index: number,
  update: (action: ActionPlanAction) => ActionPlanAction
): ActionPlan {
  return {
    ...plan,
    actions: plan.actions.map((action, i) =>
      i === index ? update(action) : action
    ),
  };
}

export function updateTitle(plan: ActionPlan, value: string): ActionPlan {
  return { ...plan, title: clamp(value, PLAN_EDIT_LIMITS.title) };
}

export function updateSummary(plan: ActionPlan, value: string): ActionPlan {
  return { ...plan, summary: clamp(value, PLAN_EDIT_LIMITS.summary) };
}

export function updateActionFields(
  plan: ActionPlan,
  index: number,
  patch: { title?: string; description?: string }
): ActionPlan {
  return mapAction(plan, index, (action) => ({
    ...action,
    title:
      patch.title !== undefined
        ? clamp(patch.title, PLAN_EDIT_LIMITS.actionTitle)
        : action.title,
    description:
      patch.description !== undefined
        ? clamp(patch.description, PLAN_EDIT_LIMITS.actionDescription)
        : action.description,
  }));
}

/** Adds an empty action row so the user can start typing. */
export function appendAction(plan: ActionPlan): ActionPlan {
  if (plan.actions.length >= PLAN_EDIT_LIMITS.maxActions) return plan;

  return {
    ...plan,
    actions: [...plan.actions, { title: "", description: "" }],
  };
}

/** Never removes the last action, so the plan always keeps one suggestion. */
export function removeAction(plan: ActionPlan, index: number): ActionPlan {
  if (plan.actions.length <= 1) return plan;

  return {
    ...plan,
    actions: plan.actions.filter((_, i) => i !== index),
  };
}

function normalizeList(items: string[], max: number): string[] {
  return items
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .slice(0, max)
    .map((item) => clamp(item, PLAN_EDIT_LIMITS.listItem));
}

/**
 * Trims, clamps, and fills blanks so the saved plan still satisfies
 * actionPlanSchema. Empty actions are dropped rather than saved half-empty.
 */
export function finalizePlan(plan: ActionPlan): ActionPlan {
  const actions = plan.actions
    .slice(0, PLAN_EDIT_LIMITS.maxActions)
    .map((action) => ({
      title:
        clamp(action.title.trim(), PLAN_EDIT_LIMITS.actionTitle) ||
        FALLBACK_ACTION_TITLE,
      description:
        clamp(action.description.trim(), PLAN_EDIT_LIMITS.actionDescription) ||
        FALLBACK_ACTION_DESCRIPTION,
    }));

  if (actions.length === 0) {
    actions.push({
      title: FALLBACK_ACTION_TITLE,
      description: FALLBACK_ACTION_DESCRIPTION,
    });
  }

  const professionalSupport = plan.professionalSupport?.trim();

  return {
    ...plan,
    title: clamp(plan.title.trim(), PLAN_EDIT_LIMITS.title) || FALLBACK_TITLE,
    summary:
      clamp(plan.summary.trim(), PLAN_EDIT_LIMITS.summary) || FALLBACK_SUMMARY,
    possibleFactors: normalizeList(plan.possibleFactors, 5),
    strengths: normalizeList(plan.strengths, 5),
    actions,
    selfCare: normalizeList(plan.selfCare, 5),
    reflectionQuestions: normalizeList(plan.reflectionQuestions, 3),
    professionalSupport: professionalSupport
      ? clamp(professionalSupport, 400)
      : null,
    disclaimer: clamp(plan.disclaimer, 300),
  };
}

/** True when the user changed anything that is editable. */
export function hasEdits(original: ActionPlan, current: ActionPlan): boolean {
  if (original.title !== current.title) return true;
  if (original.summary !== current.summary) return true;
  if (original.actions.length !== current.actions.length) return true;

  return original.actions.some((action, index) => {
    const other = current.actions[index];
    return (
      action.title !== other?.title || action.description !== other?.description
    );
  });
}
