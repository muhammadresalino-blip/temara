import { describe, it, expect } from "vitest";
import { actionPlanSchema } from "@/schemas/action-plan.schema";
import { buildActionPlan } from "@/lib/action-plan";

const validPlan = {
  summary: "Kamu sedang menghadapi tekanan dari beberapa tanggung jawab.",
  possibleContributors: ["Beban tugas terasa menumpuk"],
  strengthsAndSupports: ["Kamu sudah mau mencari cara"],
  priorities: [
    {
      title: "Pilih satu langkah kecil",
      why: "Memulai dari satu hal dapat membuat situasi terasa terkelola.",
      steps: ["Tuliskan satu tugas", "Pecah jadi 10 menit"],
      category: "STRESS_MANAGEMENT" as const,
    },
  ],
  reflectionPrompts: ["Apa satu hal yang bisa aku kendalikan hari ini?"],
  professionalSupport: null,
  disclaimer:
    "Ini adalah saran umum, bukan diagnosis atau pengganti bantuan profesional.",
};

describe("action plan schema", () => {
  it("accepts a valid plan", () => {
    expect(actionPlanSchema.safeParse(validPlan).success).toBe(true);
  });

  it("rejects more than three priorities", () => {
    const plan = {
      ...validPlan,
      priorities: [validPlan.priorities[0], validPlan.priorities[0], validPlan.priorities[0], validPlan.priorities[0]],
    };
    expect(actionPlanSchema.safeParse(plan).success).toBe(false);
  });

  it("rejects an unknown category", () => {
    const plan = {
      ...validPlan,
      priorities: [{ ...validPlan.priorities[0], category: "MAGIC_CURE" }],
    };
    expect(actionPlanSchema.safeParse(plan).success).toBe(false);
  });

  it("rejects a priority with more than three steps", () => {
    const plan = {
      ...validPlan,
      priorities: [
        { ...validPlan.priorities[0], steps: ["a", "b", "c", "d"] },
      ],
    };
    expect(actionPlanSchema.safeParse(plan).success).toBe(false);
  });
});

describe("buildActionPlan", () => {
  it("returns a schema-valid fallback when there is no conversation", () => {
    const plan = buildActionPlan([]);

    expect(actionPlanSchema.safeParse(plan).success).toBe(true);
    expect(plan.priorities.length).toBe(1);
  });

  it("caps priorities at three even when many topics are mentioned", () => {
    const plan = buildActionPlan([
      {
        role: "user",
        content:
          "aku susah tidur, cemas, kewalahan dengan kerja, masalah dengan pasangan, dan sedih",
      },
    ]);

    expect(actionPlanSchema.safeParse(plan).success).toBe(true);
    expect(plan.priorities.length).toBe(3);
  });

  it("suggests professional support when the user asks for it", () => {
    const plan = buildActionPlan([
      { role: "user", content: "aku ingin mencari psikolog atau terapi" },
    ]);

    expect(plan.professionalSupport).not.toBeNull();
    expect(plan.professionalSupport?.suggestion).toContain("konseling");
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
