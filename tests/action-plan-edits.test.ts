/**
 * Tests for the local Action Plan editor helpers (PRD.md §9: the plan must be
 * editable, copyable, and downloadable; §12: it never leaves the browser).
 */

import { describe, it, expect } from "vitest";
import { actionPlanSchema, type ActionPlan } from "@/schemas/action-plan.schema";
import {
  appendPriority,
  appendStep,
  finalizePlan,
  hasEdits,
  PLAN_EDIT_LIMITS,
  removePriority,
  removeStep,
  updatePriorityFields,
  updateStep,
  updateSummary,
} from "@/lib/action-plan-edits";

function makePlan(): ActionPlan {
  return {
    summary: "Kamu sedang menghadapi beban kerja.",
    possibleContributors: ["Beban tugas"],
    strengthsAndSupports: ["Sudah mau bercerita"],
    priorities: [
      {
        title: "Atur ulang jam tidur",
        why: "Tidur teratur membantu.",
        steps: ["Tetapkan jam tidur", "Kurangi layar"],
        category: "DAILY_HABITS",
      },
    ],
    reflectionPrompts: ["Apa yang bisa aku kendalikan?"],
    professionalSupport: null,
    disclaimer: "Ini adalah saran umum, bukan diagnosis.",
  };
}

describe("action plan editing limits", () => {
  it("clamps the summary and steps to the schema maximum", () => {
    const longSummary = updateSummary(makePlan(), "a".repeat(1000));
    expect(longSummary.summary).toHaveLength(PLAN_EDIT_LIMITS.summary);

    const longStep = updateStep(makePlan(), 0, 0, "b".repeat(1000));
    expect(longStep.priorities[0].steps[0]).toHaveLength(PLAN_EDIT_LIMITS.step);
  });

  it("allows at most three steps per priority", () => {
    let plan = makePlan();
    plan = appendStep(plan, 0);
    plan = appendStep(plan, 0);
    plan = appendStep(plan, 0);

    expect(plan.priorities[0].steps).toHaveLength(3);
  });

  it("never removes the last step of a priority", () => {
    let plan = makePlan();
    plan = removeStep(plan, 0, 0);
    const afterSecondRemove = removeStep(plan, 0, 0);

    expect(afterSecondRemove.priorities[0].steps).toHaveLength(1);
  });

  it("allows at most three priorities", () => {
    let plan = makePlan();
    plan = appendPriority(plan);
    plan = appendPriority(plan);
    plan = appendPriority(plan);

    expect(plan.priorities).toHaveLength(3);
  });

  it("never removes the last priority", () => {
    const plan = removePriority(makePlan(), 0);
    expect(plan.priorities).toHaveLength(1);
  });

  it("does not mutate the plan passed in", () => {
    const original = makePlan();
    const snapshot = JSON.stringify(original);

    updateSummary(original, "baru");
    updateStep(original, 0, 0, "baru");
    appendPriority(original);
    removeStep(original, 0, 0);

    expect(JSON.stringify(original)).toBe(snapshot);
  });
});

describe("finalizePlan", () => {
  it("trims whitespace and drops empty steps", () => {
    let plan = makePlan();
    plan = updateStep(plan, 0, 0, "  Tetapkan jam tidur  ");
    plan = appendStep(plan, 0);
    plan = updateStep(plan, 0, 2, "   ");

    const finalized = finalizePlan(plan);

    expect(finalized.priorities[0].steps).toEqual(["Tetapkan jam tidur", "Kurangi layar"]);
  });

  it("fills blanks so the result still satisfies the server schema", () => {
    let plan = makePlan();
    plan = updateSummary(plan, "   ");
    plan = updatePriorityFields(plan, 0, { title: "  ", why: "" });
    plan = updateStep(plan, 0, 0, "");
    plan = removeStep(plan, 0, 1);

    const finalized = finalizePlan(plan);

    expect(actionPlanSchema.safeParse(finalized).success).toBe(true);
    expect(finalized.priorities[0].steps).toHaveLength(1);
  });

  it("keeps a schema-valid plan valid end to end", () => {
    let plan = makePlan();
    plan = appendPriority(plan);
    plan = appendPriority(plan);
    plan = updateStep(plan, 2, 0, "Langkah ketiga");

    const finalized = finalizePlan(plan);

    expect(actionPlanSchema.safeParse(finalized).success).toBe(true);
    expect(finalized.priorities).toHaveLength(3);
  });
});

describe("hasEdits", () => {
  it("is false when nothing changed", () => {
    const original = makePlan();
    const roundTripped = finalizePlan(JSON.parse(JSON.stringify(original)));

    expect(hasEdits(original, roundTripped)).toBe(false);
  });

  it("detects a changed step", () => {
    const original = makePlan();
    const changed = updateStep(original, 0, 0, "Langkah baru");

    expect(hasEdits(original, changed)).toBe(true);
  });
});
