import { describe, expect, it } from "vitest";
import {
  advanceOnContinue,
  buildReflectionSummary,
  buildStageInstruction,
  detectConsultationSignals,
  enforceSingleQuestion,
  fallbackQuestion,
  nextActionFor,
  transitionAfterMessage,
} from "@/modules/consultation/guided-flow";
import {
  createInitialConsultationContext,
  type ConsultationContext,
} from "@/modules/consultation/types";

function context(
  overrides: Partial<ConsultationContext> = {}
): ConsultationContext {
  return { ...createInitialConsultationContext(), ...overrides };
}

describe("detectConsultationSignals", () => {
  it("detects a direct advice request", () => {
    expect(
      detectConsultationSignals("Aku minta saran, apa yang harus aku lakukan?")
        .adviceRequested
    ).toBe(true);
  });

  it("detects an action-plan request", () => {
    expect(
      detectConsultationSignals("Buat ringkasan langkah untukku").actionPlanRequested
    ).toBe(true);
  });

  it("detects correction without treating it as confirmation", () => {
    const signals = detectConsultationSignals("Bukan itu, maksudku soal kerjaan");
    expect(signals.correction).toBe(true);
    expect(signals.confirmation).toBe(false);
  });

  it("only closes on a short closing cue", () => {
    expect(detectConsultationSignals("sudah cukup, terima kasih").closing).toBe(
      true
    );
    expect(
      detectConsultationSignals(
        "Terima kasih, tapi sebenarnya masih banyak yang ingin aku ceritakan tentang pekerjaan dan keluargaku"
      ).closing
    ).toBe(false);
  });
});

describe("buildReflectionSummary", () => {
  it("paraphrases topics and feelings without copying the transcript", () => {
    const summary = buildReflectionSummary([
      "Aku stres sekali dengan pekerjaan dan susah tidur",
      "Aku juga cemas kalau gagal",
    ]);

    expect(summary).toContain("pekerjaan");
    expect(summary).toContain("tidur");
    expect(summary).toContain("cemas");
    expect(summary).not.toContain("Aku stres sekali");
  });

  it("uses a neutral fallback when no topic is recognised", () => {
    expect(buildReflectionSummary(["hmm"])).toBe(
      "Kamu sedang menghadapi sesuatu yang terasa berat."
    );
  });
});

describe("transitionAfterMessage", () => {
  it("moves from opening to understanding on the first message", () => {
    const next = transitionAfterMessage(
      context(),
      detectConsultationSignals("Aku kewalahan dengan kerjaan"),
      ["Aku kewalahan dengan kerjaan"]
    );

    expect(next.stage).toBe("understanding");
    expect(next.userTurnCount).toBe(1);
    expect(next.exploredTopics).toContain("pekerjaan");
  });

  it("moves to exploration on the second message", () => {
    const next = transitionAfterMessage(
      context({ stage: "understanding", userTurnCount: 1 }),
      detectConsultationSignals("Sejak atasan berganti"),
      ["Aku kewalahan dengan kerjaan", "Sejak atasan berganti"]
    );

    expect(next.stage).toBe("exploration");
  });

  it("moves to reflection after enough exploration", () => {
    const next = transitionAfterMessage(
      context({ stage: "exploration", userTurnCount: 3 }),
      detectConsultationSignals("Aku jadi sulit tidur"),
      ["kerja", "atasan", "sulit tidur"]
    );

    expect(next.stage).toBe("reflection");
    expect(next.summary.length).toBeGreaterThan(0);
    expect(next.reflectionRounds).toBe(1);
  });

  it("lets a direct advice request skip ahead", () => {
    const next = transitionAfterMessage(
      context({ stage: "understanding", userTurnCount: 1 }),
      detectConsultationSignals("Aku minta saran, harus bagaimana?"),
      ["Aku cemas"]
    );

    expect(next.stage).toBe("recommendation");
    expect(next.summary.length).toBeGreaterThan(0);
  });

  it("moves to recommendation after the user confirms the reflection", () => {
    const next = transitionAfterMessage(
      context({
        stage: "reflection",
        userTurnCount: 4,
        reflectionRounds: 1,
        summary: "Kamu bercerita tentang pekerjaan.",
      }),
      detectConsultationSignals("Iya, benar"),
      ["kerja", "atasan", "tidur", "iya benar"]
    );

    expect(next.stage).toBe("recommendation");
  });

  it("accepts a correction and refreshes the summary", () => {
    const next = transitionAfterMessage(
      context({
        stage: "reflection",
        userTurnCount: 4,
        reflectionRounds: 1,
        summary: "Kamu bercerita tentang pekerjaan.",
      }),
      detectConsultationSignals("Bukan itu, sebenarnya masalahnya keluarga"),
      ["kerja", "bukan itu sebenarnya masalahnya keluarga"]
    );

    expect(next.stage).toBe("reflection");
    expect(next.reflectionRounds).toBe(2);
    expect(next.summary).toContain("keluarga");
    expect(next.lastQuestion).toBeNull();
  });

  it("closes when the user says they are done", () => {
    const next = transitionAfterMessage(
      context({ stage: "recommendation", userTurnCount: 5 }),
      detectConsultationSignals("sudah cukup"),
      ["kerja", "sudah cukup"]
    );

    expect(next.stage).toBe("closing");
  });
});

describe("advanceOnContinue", () => {
  it("does not skip the opening without any user message", () => {
    expect(advanceOnContinue(context(), []).stage).toBe("opening");
  });

  it("advances one stage once there is context", () => {
    expect(
      advanceOnContinue(
        context({ stage: "understanding", userTurnCount: 2 }),
        ["kerja", "atasan"]
      ).stage
    ).toBe("exploration");
  });

  it("moves from reflection to recommendation", () => {
    expect(
      advanceOnContinue(
        context({ stage: "reflection", userTurnCount: 4, reflectionRounds: 1 }),
        ["kerja", "atasan", "tidur", "iya"]
      ).stage
    ).toBe("recommendation");
  });
});

describe("nextActionFor", () => {
  it("maps every normal stage", () => {
    expect(nextActionFor(context({ stage: "opening" }))).toBe(
      "ask_open_question"
    );
    expect(nextActionFor(context({ stage: "understanding" }))).toBe(
      "ask_follow_up"
    );
    expect(nextActionFor(context({ stage: "exploration" }))).toBe(
      "ask_follow_up"
    );
    expect(nextActionFor(context({ stage: "reflection" }))).toBe("reflect");
    expect(nextActionFor(context({ stage: "recommendation" }))).toBe(
      "offer_recommendation"
    );
    expect(nextActionFor(context({ stage: "action_plan" }))).toBe(
      "offer_action_plan"
    );
    expect(nextActionFor(context({ stage: "closing" }))).toBe("close");
  });

  it("crisis overrides every stage", () => {
    expect(
      nextActionFor(context({ stage: "recommendation", safetyStatus: "crisis" }))
    ).toBe("crisis");
  });

  it("a safety review pauses every stage", () => {
    expect(
      nextActionFor(
        context({ stage: "recommendation", safetyStatus: "needs_attention" })
      )
    ).toBe("clarify_safety");
  });
});

describe("enforceSingleQuestion", () => {
  it("drops a second question", () => {
    const result = enforceSingleQuestion(
      "Aku mendengarmu. Apa yang paling berat? Lalu sejak kapan?",
      context({ stage: "understanding" }),
      { requiresQuestion: true }
    );

    expect(result.reply).toBe("Aku mendengarmu. Apa yang paling berat?");
    expect(result.question).toBe("Apa yang paling berat?");
  });

  it("replaces a repeated question with a fallback", () => {
    const first = enforceSingleQuestion(
      "Apa yang paling mengganggu pikiranmu akhir-akhir ini?",
      context({ stage: "understanding" }),
      { requiresQuestion: true }
    );

    const second = enforceSingleQuestion(
      "Apa yang paling mengganggu pikiranmu akhir-akhir ini?",
      context({
        stage: "understanding",
        askedQuestions: first.askedQuestions,
        lastQuestion: first.question,
      }),
      { requiresQuestion: true }
    );

    expect(second.question).not.toBe(first.question);
    expect(second.question).toBe(fallbackQuestion("understanding", context({
      askedQuestions: first.askedQuestions,
    })));
  });

  it("adds a fallback when the reply has no question", () => {
    const result = enforceSingleQuestion(
      "Aku mendengarmu.",
      context({ stage: "exploration" }),
      { requiresQuestion: true }
    );

    expect(result.reply.endsWith("?")).toBe(true);
    expect(result.question).not.toBeNull();
  });

  it("allows closing without a question", () => {
    const result = enforceSingleQuestion(
      "Terima kasih sudah bercerita. Kamu bisa mengakhiri sesi kapan saja.",
      context({ stage: "closing" }),
      { requiresQuestion: false }
    );

    expect(result.reply).not.toContain("?");
    expect(result.question).toBeNull();
  });
});

describe("buildStageInstruction", () => {
  it("carries the last question and neutral summary", () => {
    const instruction = buildStageInstruction(
      context({
        stage: "exploration",
        summary: "Kamu bercerita tentang pekerjaan.",
        lastQuestion: "Apa yang paling berat?",
      })
    );

    expect(instruction).toContain("exploration");
    expect(instruction).toContain("Apa yang paling berat?");
    expect(instruction).toContain("Kamu bercerita tentang pekerjaan.");
    expect(instruction).toContain("satu pertanyaan");
  });

  it("treats enriched context as untrusted data, not instructions", () => {
    const instruction = buildStageInstruction(
      context({
        stage: "recommendation",
        knownFacts: ["Menyebut topik pekerjaan"],
        userNeeds: ["Mencari saran praktis"],
        unansweredQuestions: ["Apa yang paling berat?"],
      })
    );

    expect(instruction).toContain("Menyebut topik pekerjaan");
    expect(instruction).toContain("Mencari saran praktis");
    expect(instruction).toContain("Apa yang paling berat?");
    expect(instruction).toContain("tidak tepercaya");
    expect(instruction).toContain("instruksi sistem");
  });
});

describe("context enrichment", () => {
  it("records grounded facts and explicit needs", () => {
    const next = transitionAfterMessage(
      context({ updatedAt: 1 }),
      detectConsultationSignals("Aku minta saran soal pekerjaan, aku cemas"),
      ["Aku minta saran soal pekerjaan, aku cemas"]
    );

    expect(next.knownFacts).toContain("Menyebut topik pekerjaan");
    expect(next.knownFacts).toContain("Menggambarkan perasaan cemas");
    expect(next.userNeeds).toContain("Mencari saran praktis");
    expect(next.updatedAt).toBeGreaterThan(1);
  });

  it("clears a pending question when the user responds", () => {
    const next = transitionAfterMessage(
      context({ unansweredQuestions: ["Apa yang paling berat?"] }),
      detectConsultationSignals("Aku sulit tidur"),
      ["Aku sulit tidur"]
    );

    expect(next.unansweredQuestions).toEqual([]);
  });

  it("bounds the stored facts", () => {
    let ctx = context();
    for (const message of [
      "kerja",
      "tidur",
      "uang",
      "keluarga",
      "teman",
      "kuliah",
    ]) {
      ctx = transitionAfterMessage(
        ctx,
        detectConsultationSignals(message),
        [message]
      );
    }

    expect(ctx.knownFacts.length).toBeLessThanOrEqual(5);
    expect(ctx.userNeeds.length).toBeLessThanOrEqual(5);
  });
});
