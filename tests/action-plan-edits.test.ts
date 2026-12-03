/**
 * Tests for the local Action Plan editor helpers (PRD.md §9: the plan must be
 * editable, copyable, and downloadable; §12: it never leaves the browser).
 */

import { describe, it, expect } from "vitest";
import {
  ACTION_PLAN_DISCLAIMER,
  ACTION_PLAN_TITLE,
  actionPlanSchema,
  type ActionPlan,
} from "@/schemas/action-plan.schema";
import {
  appendAction,
  finalizePlan,
  hasEdits,
  PLAN_EDIT_LIMITS,
  removeAction,
  updateActionFields,
  updateSummary,
  updateTitle,
} from "@/lib/action-plan-edits";

function makePlan(): ActionPlan {
  return {
    title: ACTION_PLAN_TITLE,
    summary: "Kamu sedang menghadapi beban kerja.",
    possibleFactors: ["Beban tugas"],
    strengths: ["Sudah mau bercerita"],
    actions: [
      {
        title: "Atur ulang jam tidur",
        description: "Tetapkan jam tidur dan kurangi layar sebelum tidur.",
      },
    ],
    selfCare: ["Beri jeda untuk bernapas."],
    reflectionQuestions: ["Apa yang bisa aku kendalikan?"],
    professionalSupport: null,
    disclaimer: ACTION_PLAN_DISCLAIMER,
  };
}

describe("action plan editing limits", () => {
  it("clamps the title, summary, and action text to the schema maximum", () => {
    const longTitle = updateTitle(makePlan(), "a".repeat(1000));
    expect(longTitle.title).toHaveLength(PLAN_EDIT_LIMITS.title);

    const longSummary = updateSummary(makePlan(), "b".repeat(1000));
    expect(longSummary.summary).toHaveLength(PLAN_EDIT_LIMITS.summary);

    const longAction = updateActionFields(makePlan(), 0, {
      title: "c".repeat(1000),
      description: "d".repeat(1000),
    });
    expect(longAction.actions[0].title).toHaveLength(
      PLAN_EDIT_LIMITS.actionTitle
    );
    expect(longAction.actions[0].description).toHaveLength(
      PLAN_EDIT_LIMITS.actionDescription
    );
  });

  it("allows at most three actions", () => {
    let plan = makePlan();
    plan = appendAction(plan);
    plan = appendAction(plan);
    plan = appendAction(plan);

    expect(plan.actions).toHaveLength(3);
  });

  it("never removes the last action", () => {
    const plan = removeAction(makePlan(), 0);
    expect(plan.actions).toHaveLength(1);
  });

  it("does not mutate the plan passed in", () => {
    const original = makePlan();
    const snapshot = JSON.stringify(original);

    updateTitle(original, "baru");
    updateSummary(original, "baru");
    updateActionFields(original, 0, { title: "baru" });
    appendAction(original);
    removeAction(original, 0);

    expect(JSON.stringify(original)).toBe(snapshot);
  });
});

describe("finalizePlan", () => {
  it("trims whitespace and fills blank action fields", () => {
    let plan = makePlan();
    plan = updateActionFields(plan, 0, {
      title: "  Tetapkan jam tidur  ",
      description: "   ",
    });

    const finalized = finalizePlan(plan);

    expect(finalized.actions[0].title).toBe("Tetapkan jam tidur");
    expect(finalized.actions[0].description.length).toBeGreaterThan(0);
  });

  it("fills blanks so the result still satisfies the server schema", () => {
    let plan = makePlan();
    plan = updateTitle(plan, "   ");
    plan = updateSummary(plan, "   ");
    plan = updateActionFields(plan, 0, { title: "  ", description: "" });

    const finalized = finalizePlan(plan);

    expect(actionPlanSchema.safeParse(finalized).success).toBe(true);
    expect(finalized.actions).toHaveLength(1);
  });

  it("drops empty list items and clamps the support string", () => {
    const plan = finalizePlan({
      ...makePlan(),
      possibleFactors: ["  ", "Beban tugas", "a".repeat(500)],
      professionalSupport: `  ${"b".repeat(500)}  `,
    });

    expect(plan.possibleFactors).toEqual([
      "Beban tugas",
      "a".repeat(PLAN_EDIT_LIMITS.listItem),
    ]);
    expect(plan.professionalSupport).toHaveLength(400);
  });

  it("keeps a schema-valid plan valid end to end", () => {
    let plan = makePlan();
    plan = appendAction(plan);
    plan = appendAction(plan);
    plan = updateActionFields(plan, 2, { title: "Langkah ketiga" });

    const finalized = finalizePlan(plan);

    expect(actionPlanSchema.safeParse(finalized).success).toBe(true);
    expect(finalized.actions).toHaveLength(3);
  });
});

describe("hasEdits", () => {
  it("is false when nothing changed", () => {
    const original = makePlan();
    const roundTripped = finalizePlan(JSON.parse(JSON.stringify(original)));

    expect(hasEdits(original, roundTripped)).toBe(false);
  });

  it("detects a changed action description", () => {
    const original = makePlan();
    const changed = updateActionFields(original, 0, {
      description: "Penjelasan baru",
    });

    expect(hasEdits(original, changed)).toBe(true);
  });

  it("detects a changed plan title", () => {
    expect(hasEdits(makePlan(), updateTitle(makePlan(), "Judul baru"))).toBe(
      true
    );
  });
});
