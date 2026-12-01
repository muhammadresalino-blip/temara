import type { ActionPlan, ActionPlanPriority } from "@/schemas/action-plan.schema";

/**
 * Pure helpers for editing an Action Plan in the browser (PRD.md §9: the plan
 * must be editable, copyable, and downloadable).
 *
 * Everything here is local-only: the edited plan lives in this tab's
 * sessionStorage and is never sent back to the server (PRD.md §12).
 *
 * Limits mirror schemas/action-plan.schema.ts so an edited plan stays valid:
 * at most 3 priorities, each with 1-3 steps.
 */
export const PLAN_EDIT_LIMITS = {
  maxPriorities: 3,
  maxStepsPerPriority: 3,
  summary: 600,
  title: 160,
  why: 400,
  step: 240,
} as const;

export const FALLBACK_SUMMARY = "Rencana langkah kecil yang bisa dicoba.";
export const FALLBACK_TITLE = "Langkah kecil";
export const FALLBACK_WHY = "Langkah kecil yang bisa dicoba hari ini.";
export const FALLBACK_STEP = "Pilih satu hal kecil yang bisa dilakukan hari ini.";

function clamp(value: string, max: number): string {
  return value.slice(0, max);
}

function mapPriority(
  plan: ActionPlan,
  index: number,
  update: (priority: ActionPlanPriority) => ActionPlanPriority
): ActionPlan {
  return {
    ...plan,
    priorities: plan.priorities.map((priority, i) =>
      i === index ? update(priority) : priority
    ),
  };
}

export function updateSummary(plan: ActionPlan, value: string): ActionPlan {
  return { ...plan, summary: clamp(value, PLAN_EDIT_LIMITS.summary) };
}

export function updatePriorityFields(
  plan: ActionPlan,
  index: number,
  patch: { title?: string; why?: string }
): ActionPlan {
  return mapPriority(plan, index, (priority) => ({
    ...priority,
    title:
      patch.title !== undefined
        ? clamp(patch.title, PLAN_EDIT_LIMITS.title)
        : priority.title,
    why:
      patch.why !== undefined
        ? clamp(patch.why, PLAN_EDIT_LIMITS.why)
        : priority.why,
  }));
}

export function updateStep(
  plan: ActionPlan,
  priorityIndex: number,
  stepIndex: number,
  value: string
): ActionPlan {
  return mapPriority(plan, priorityIndex, (priority) => ({
    ...priority,
    steps: priority.steps.map((step, i) =>
      i === stepIndex ? clamp(value, PLAN_EDIT_LIMITS.step) : step
    ),
  }));
}

/** Adds an empty step row so the user can start typing. */
export function appendStep(plan: ActionPlan, priorityIndex: number): ActionPlan {
  return mapPriority(plan, priorityIndex, (priority) =>
    priority.steps.length >= PLAN_EDIT_LIMITS.maxStepsPerPriority
      ? priority
      : { ...priority, steps: [...priority.steps, ""] }
  );
}

/** Never removes the last step, so a priority always keeps one actionable row. */
export function removeStep(
  plan: ActionPlan,
  priorityIndex: number,
  stepIndex: number
): ActionPlan {
  return mapPriority(plan, priorityIndex, (priority) =>
    priority.steps.length <= 1
      ? priority
      : {
          ...priority,
          steps: priority.steps.filter((_, i) => i !== stepIndex),
        }
  );
}

export function appendPriority(plan: ActionPlan): ActionPlan {
  if (plan.priorities.length >= PLAN_EDIT_LIMITS.maxPriorities) return plan;

  return {
    ...plan,
    priorities: [
      ...plan.priorities,
      {
        title: "",
        why: "",
        steps: [""],
        category: "STRESS_MANAGEMENT",
      },
    ],
  };
}

export function removePriority(plan: ActionPlan, index: number): ActionPlan {
  if (plan.priorities.length <= 1) return plan;

  return {
    ...plan,
    priorities: plan.priorities.filter((_, i) => i !== index),
  };
}

function normalizeSteps(steps: string[]): string[] {
  const cleaned = steps
    .map((step) => step.trim())
    .filter((step) => step.length > 0)
    .slice(0, PLAN_EDIT_LIMITS.maxStepsPerPriority);

  return cleaned.length > 0 ? cleaned : [FALLBACK_STEP];
}

/**
 * Trims, clamps, and fills blanks so the saved plan still satisfies
 * actionPlanSchema. Empty priorities are dropped rather than saved half-empty.
 */
export function finalizePlan(plan: ActionPlan): ActionPlan {
  const priorities = plan.priorities
    .slice(0, PLAN_EDIT_LIMITS.maxPriorities)
    .map((priority) => ({
      ...priority,
      title: clamp(priority.title.trim(), PLAN_EDIT_LIMITS.title) || FALLBACK_TITLE,
      why: clamp(priority.why.trim(), PLAN_EDIT_LIMITS.why) || FALLBACK_WHY,
      steps: normalizeSteps(priority.steps),
    }));

  if (priorities.length === 0) {
    priorities.push({
      title: FALLBACK_TITLE,
      why: FALLBACK_WHY,
      steps: [FALLBACK_STEP],
      category: "STRESS_MANAGEMENT",
    });
  }

  return {
    ...plan,
    summary: clamp(plan.summary.trim(), PLAN_EDIT_LIMITS.summary) || FALLBACK_SUMMARY,
    priorities,
  };
}

/** True when the user changed anything that is editable. */
export function hasEdits(original: ActionPlan, current: ActionPlan): boolean {
  if (original.summary !== current.summary) return true;
  if (original.priorities.length !== current.priorities.length) return true;

  return original.priorities.some((priority, index) => {
    const other = current.priorities[index];
    if (
      priority.title !== other.title ||
      priority.why !== other.why ||
      priority.steps.length !== other.steps.length
    ) {
      return true;
    }
    return priority.steps.some((step, stepIndex) => step !== other.steps[stepIndex]);
  });
}
