/**
 * Guided consultation application service.
 *
 * The route layer owns session validation and rate limiting; this service owns
 * stage transitions, the provider call, output safety, and ephemeral context.
 */

import { SAFE_SYSTEM_PROMPT } from "@/ai/prompts";
import { callAIWithCircuitBreaker, validateAIOutput } from "@/lib/ai";
import {
  buildCrisisReply,
  detectCrisis,
  detectPromptInjection,
  filterAIOutput,
} from "@/lib/safety";
import {
  appendMessage,
  getConsultationContext,
  getMessages,
  isCrisis,
  markCrisis,
  updateConsultationContext,
} from "@/lib/session";
import {
  advanceOnContinue,
  buildReflectionSummary,
  buildStageInstruction,
  detectConsultationSignals,
  enforceSingleQuestion,
  nextActionFor,
  transitionAfterMessage,
  type ConsultationSignals,
} from "./guided-flow";
import {
  createInitialConsultationContext,
  toConsultationTurn,
  type ConsultationContext,
  type ConsultationTurn,
  type ConsultationStage,
} from "./types";

export interface CrisisResource {
  name: string;
  phone: string;
  region: string;
  notes?: string;
}

export interface ConsultationReply {
  message: string;
  consultation: ConsultationTurn;
  safety: { status: "normal" | "crisis" };
  resources?: CrisisResource[];
  showActionPlan?: boolean;
}

export interface ContinueReply {
  consultation: ConsultationTurn;
  safety: { status: "normal" | "crisis" };
  message?: string;
}

function crisisReply(context: ConsultationContext): ConsultationReply {
  const crisis = buildCrisisReply();
  const next: ConsultationContext = {
    ...context,
    safetyStatus: "crisis",
  };

  return {
    message: crisis.reply,
    consultation: toConsultationTurn(next, "crisis"),
    safety: { status: "crisis" },
    resources: crisis.resources,
    showActionPlan: false,
  };
}

function reflectionMessage(
  context: ConsultationContext,
  signals: ConsultationSignals
): string {
  if (signals.correction) {
    return `Terima kasih sudah mengoreksi. Jadi, ${context.summary} Apakah sekarang pemahaman saya lebih tepat?`;
  }
  return `Kalau saya memahami ceritamu dengan benar, ${context.summary} Apakah pemahaman saya sudah tepat?`;
}

function deterministicReply(
  context: ConsultationContext,
  signals: ConsultationSignals
): string {
  switch (context.stage) {
    case "reflection":
      return reflectionMessage(context, signals);
    case "action_plan":
      return "Kita bisa menyusun langkah awal dari ceritamu. Gunakan tombol \"Buat ringkasan langkah\" untuk melihat, mengedit, lalu menyalin atau mengunduhnya. Apakah kamu ingin menyusunnya sekarang?";
    case "closing":
      return `Terima kasih sudah bercerita. ${context.summary} Kamu bisa mengakhiri sesi kapan saja; salin atau unduh ringkasan sebelum sesi berakhir.`;
    case "opening":
      return "Selamat datang di Temara. Apa yang sedang paling terasa berat untukmu saat ini?";
    case "understanding":
    case "exploration":
    case "recommendation":
      return "";
  }
}

function providerFallbackReply(context: ConsultationContext): string {
  switch (context.stage) {
    case "understanding":
      return "Terima kasih sudah berbagi. Saya di sini untuk mendengarkan. Apa hal yang paling terasa mengganggu saat ini?";
    case "exploration":
      return "Terima kasih sudah menceritakan lebih lanjut. Bagaimana situasi ini memengaruhi harimu?";
    case "recommendation":
      return "Dari ceritamu, langkah kecil yang mungkin membantu adalah memilih satu hal yang bisa kamu kendalikan hari ini, lalu memberi waktu istirahat singkat. Langkah kecil mana yang paling mungkin kamu coba?";
    default:
      return deterministicReply(context, {
        adviceRequested: false,
        actionPlanRequested: false,
        correction: false,
        confirmation: false,
        closing: false,
      });
  }
}

function requiresQuestion(stage: ConsultationStage): boolean {
  return (
    stage === "opening" ||
    stage === "understanding" ||
    stage === "exploration" ||
    stage === "reflection" ||
    stage === "recommendation" ||
    stage === "action_plan"
  );
}

function finaliseReply(
  raw: string,
  context: ConsultationContext
): { reply: string; question: string | null; askedQuestions: string[] } {
  const validated = validateAIOutput(raw);
  const enforced = enforceSingleQuestion(validated, context, {
    requiresQuestion: requiresQuestion(context.stage),
  });
  const filtered = filterAIOutput(enforced.reply);

  return {
    reply: filtered,
    question: enforced.question,
    askedQuestions: enforced.askedQuestions,
  };
}

async function generateReply(
  context: ConsultationContext,
  signals: ConsultationSignals,
  history: Array<{ role: "user" | "assistant"; content: string }>,
  userMessage: string
): Promise<string> {
  const deterministic = deterministicReply(context, signals);
  if (deterministic) return deterministic;

  const systemPrompt = `${SAFE_SYSTEM_PROMPT}\n\n${buildStageInstruction(context)}`;

  try {
    return await callAIWithCircuitBreaker(
      [...history, { role: "user", content: userMessage }],
      { systemPrompt }
    );
  } catch {
    // The chat still responds with a safe, generic continuation; education and
    // crisis paths never depend on the provider.
    return providerFallbackReply(context);
  }
}

export async function respondToMessage(input: {
  sessionId: string;
  message: string;
}): Promise<ConsultationReply> {
  const context =
    (await getConsultationContext(input.sessionId)) ??
    createInitialConsultationContext();

  // Crisis is sticky and overrides the ordinary flow.
  if ((await isCrisis(input.sessionId)) || context.safetyStatus === "crisis") {
    return crisisReply(context);
  }

  const check = detectCrisis(input.message);
  if (check.isCrisis) {
    await markCrisis(input.sessionId);
    return crisisReply(context);
  }

  // Prompt-injection attempts are rejected before the provider and are never
  // stored in the ephemeral context.
  const injection = detectPromptInjection(input.message);
  if (injection.isInjection) {
    return {
      message:
        injection.safeResponse ??
        "Saya tidak dapat membantu dengan permintaan tersebut. Saya siap mendengarkan apa yang sedang kamu rasakan.",
      consultation: toConsultationTurn(context, nextActionFor(context)),
      safety: { status: "normal" },
    };
  }

  const history = await getMessages(input.sessionId);
  const previousUserMessages = history
    .filter((message) => message.role === "user")
    .map((message) => message.content);

  const signals = detectConsultationSignals(input.message);
  const nextContext = transitionAfterMessage(context, signals, [
    ...previousUserMessages,
    input.message,
  ]);

  await appendMessage(input.sessionId, {
    role: "user",
    content: input.message,
  });

  const raw = await generateReply(
    nextContext,
    signals,
    history,
    input.message
  );

  const finalised = finaliseReply(raw, nextContext);

  nextContext.lastQuestion = finalised.question;
  nextContext.askedQuestions = finalised.askedQuestions;
  nextContext.safetyStatus = "normal";

  if (!nextContext.summary) {
    nextContext.summary = buildReflectionSummary([
      ...previousUserMessages,
      input.message,
    ]);
  }

  await updateConsultationContext(input.sessionId, nextContext);
  await appendMessage(input.sessionId, {
    role: "assistant",
    content: finalised.reply,
  });

  return {
    message: finalised.reply,
    consultation: toConsultationTurn(
      nextContext,
      nextActionFor(nextContext)
    ),
    safety: { status: "normal" },
  };
}

export async function continueConsultation(input: {
  sessionId: string;
  intent: "continue";
}): Promise<ContinueReply> {
  const context =
    (await getConsultationContext(input.sessionId)) ??
    createInitialConsultationContext();

  if ((await isCrisis(input.sessionId)) || context.safetyStatus === "crisis") {
    const crisis = crisisReply(context);
    return {
      consultation: crisis.consultation,
      safety: crisis.safety,
      message: crisis.message,
    };
  }

  const history = await getMessages(input.sessionId);
  const userMessages = history
    .filter((message) => message.role === "user")
    .map((message) => message.content);

  const nextContext = advanceOnContinue(context, userMessages);
  await updateConsultationContext(input.sessionId, nextContext);

  return {
    consultation: toConsultationTurn(
      nextContext,
      nextActionFor(nextContext)
    ),
    safety: { status: nextContext.safetyStatus },
  };
}
