import { describe, it, expect } from "vitest";
import {
  ACTION_PLAN_DISCLAIMER,
  ACTION_PLAN_TITLE,
  actionPlanSchema,
  type ActionPlan,
} from "@/schemas/action-plan.schema";
import { buildActionPlan } from "@/lib/action-plan";
import { parseStoredPlan } from "@/modules/action-plan/storage";
import { planToText } from "@/modules/action-plan/text";

const validPlan: ActionPlan = {
  title: ACTION_PLAN_TITLE,
  summary: "Kamu sedang menghadapi tekanan dari beberapa tanggung jawab.",
  possibleFactors: ["Beban tugas terasa menumpuk"],
  strengths: ["Kamu sudah mau mencari cara"],
  actions: [
    {
      title: "Pilih satu langkah kecil",
      description:
        "Tuliskan satu tugas, lalu pecah menjadi langkah yang selesai dalam 10 menit.",
    },
  ],
  selfCare: ["Sisihkan jeda singkat untuk bernapas."],
  reflectionQuestions: ["Apa satu hal yang bisa aku kendalikan hari ini?"],
  professionalSupport: null,
  disclaimer: ACTION_PLAN_DISCLAIMER,
};

describe("action plan schema", () => {
  it("accepts a valid plan", () => {
    expect(actionPlanSchema.safeParse(validPlan).success).toBe(true);
  });

  it("rejects more than three actions", () => {
    const plan = {
      ...validPlan,
      actions: [
        validPlan.actions[0],
        validPlan.actions[0],
        validPlan.actions[0],
        validPlan.actions[0],
      ],
    };
    expect(actionPlanSchema.safeParse(plan).success).toBe(false);
  });

  it("requires at least one action", () => {
    expect(
      actionPlanSchema.safeParse({ ...validPlan, actions: [] }).success
    ).toBe(false);
  });

  it("requires professional support to be a string or null", () => {
    expect(
      actionPlanSchema.safeParse({
        ...validPlan,
        professionalSupport: { suggestion: "konseling" },
      }).success
    ).toBe(false);
  });

  it("rejects an action without a description", () => {
    expect(
      actionPlanSchema.safeParse({
        ...validPlan,
        actions: [{ title: "Langkah" }],
      }).success
    ).toBe(false);
  });
});

describe("buildActionPlan", () => {
  it("returns a schema-valid fallback when there is no conversation", () => {
    const plan = buildActionPlan([]);

    expect(actionPlanSchema.safeParse(plan).success).toBe(true);
    expect(plan.actions).toHaveLength(1);
    expect(plan.title).toBe(ACTION_PLAN_TITLE);
  });

  it("caps actions at three even when many topics are mentioned", () => {
    const plan = buildActionPlan([
      {
        role: "user",
        content:
          "aku susah tidur, cemas, kewalahan dengan kerja, masalah dengan pasangan, dan sedih",
      },
    ]);

    expect(actionPlanSchema.safeParse(plan).success).toBe(true);
    expect(plan.actions).toHaveLength(3);
  });

  it("turns a topic into an action and a self-care suggestion", () => {
    const plan = buildActionPlan([
      { role: "user", content: "aku susah tidur akhir-akhir ini" },
    ]);

    expect(plan.actions[0].title).toContain("jam tidur");
    expect(plan.selfCare[0]).toContain("tidur");
    expect(plan.possibleFactors).toContain("Hal yang berkaitan dengan pola tidur");
  });

  it("suggests professional support when the user asks for it", () => {
    const plan = buildActionPlan([
      { role: "user", content: "aku ingin mencari psikolog atau terapi" },
    ]);

    expect(plan.professionalSupport).not.toBeNull();
    expect(plan.professionalSupport).toContain("konseling");
  });

  it("never echoes the raw user message into the plan", () => {
    const raw = "namaku Budi, nomor 081234567890, aku susah tidur";
    const plan = buildActionPlan([{ role: "user", content: raw }]);
    const serialized = JSON.stringify(plan);

    expect(serialized).not.toContain("Budi");
    expect(serialized).not.toContain("081234567890");
    expect(serialized).toContain("pola tidur");
  });
});

describe("parseStoredPlan", () => {
  it("accepts a plan in the current shape", () => {
    const result = parseStoredPlan(JSON.stringify(validPlan));

    expect(result.status).toBe("valid");
    if (result.status === "valid") {
      expect(result.migrated).toBe(false);
      expect(result.plan.actions[0].title).toBe("Pilih satu langkah kecil");
    }
  });

  it("migrates a pre-Fase-6 plan with priorities", () => {
    const legacy = {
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
      professionalSupport: {
        suggestion: "Pertimbangkan konseling.",
        reason: "Jika beban berlanjut.",
      },
      disclaimer: "Ini adalah saran umum, bukan diagnosis.",
    };

    const result = parseStoredPlan(JSON.stringify(legacy));

    expect(result.status).toBe("valid");
    if (result.status === "valid") {
      expect(result.migrated).toBe(true);
      expect(result.plan.actions[0].title).toBe("Atur ulang jam tidur");
      expect(result.plan.actions[0].description).toContain("Kurangi layar");
      expect(result.plan.professionalSupport).toContain("konseling");
    }
  });

  it("rejects malformed JSON and unknown shapes", () => {
    expect(parseStoredPlan("{not-json").status).toBe("invalid");
    expect(parseStoredPlan(JSON.stringify({ hello: "world" })).status).toBe(
      "invalid"
    );
  });

  it("reports an empty store", () => {
    expect(parseStoredPlan(null).status).toBe("empty");
  });
});

describe("planToText", () => {
  it("renders the plan for copy and download without leaking internals", () => {
    const text = planToText(validPlan);

    expect(text).toContain(ACTION_PLAN_TITLE);
    expect(text).toContain("Pilih satu langkah kecil");
    expect(text).toContain("Perawatan diri");
    expect(text).toContain(ACTION_PLAN_DISCLAIMER);
    expect(text).not.toContain("priorities");
  });
});
