/**
 * Guided consultation application service.
 *
 * The route layer owns session validation and rate limiting; this service owns
 * stage transitions, the provider call, output safety, and ephemeral context.
 */

import { SAFE_SYSTEM_PROMPT } from "@/ai/prompts";
import { callAIWithCircuitBreaker, validateAIOutput } from "@/lib/ai";
import {
  assessSafety,
  buildCrisisReply,
  buildSafetyClarificationReply,
  detectPromptInjection,
  filterAIOutput,
  isExplicitSafetyDenial,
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
  type ConsultationSafetyStatus,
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
  safety: { status: ConsultationSafetyStatus };
  resources?: CrisisResource[];
  showActionPlan?: boolean;
}

export interface ContinueReply {
  consultation: ConsultationTurn;
  safety: { status: ConsultationSafetyStatus };
  message?: string;
}

function crisisReply(context: ConsultationContext): ConsultationReply {
  const crisis = buildCrisisReply();
  const next: ConsultationContext = {
    ...context,
    safetyStatus: "crisis",
    updatedAt: Date.now(),
  };

  return {
    message: crisis.reply,
    consultation: toConsultationTurn(next, "crisis"),
    safety: { status: "crisis" },
    resources: crisis.resources,
    showActionPlan: false,
  };
}

/**
 * Pauses the ordinary flow for a careful safety clarification. The exchange is
 * kept in the ephemeral history so the next message has context, but it does
 * not advance the guided stage or count as a consultation turn.
 */
async function safetyClarification(
  sessionId: string,
  context: ConsultationContext,
  userMessage: string
): Promise<ConsultationReply> {
  const clarification = buildSafetyClarificationReply();
  const next: ConsultationContext = {
    ...context,
    safetyStatus: "needs_attention",
    unansweredQuestions: [
      "Apakah kamu berada dalam bahaya langsung atau punya pikiran untuk menyakiti diri?",
    ],
    updatedAt: Date.now(),
  };

  await appendMessage(sessionId, { role: "user", content: userMessage });
  await appendMessage(sessionId, {
    role: "assistant",
    content: clarification.reply,
  });
  await updateConsultationContext(sessionId, next);

  return {
    message: clarification.reply,
    consultation: toConsultationTurn(next, "clarify_safety"),
    safety: { status: "needs_attention" },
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

  return await callAIWithCircuitBreaker(
    [...history, { role: "user", content: userMessage }],
    { systemPrompt }
  );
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

  // Layered routing: direct risk starts the crisis flow, ambiguous risk pauses
  // the ordinary flow for a clarification, and only a clear message continues.
  const assessment = assessSafety(input.message);
  if (assessment.status === "crisis") {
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
      // Rejected input never clears an active safety review.
      safety: { status: context.safetyStatus },
    };
  }

  const inSafetyReview = context.safetyStatus === "needs_attention";
  const explicitlySafe = isExplicitSafetyDenial(input.message);

  if (assessment.status === "needs_attention" || inSafetyReview) {
    // Repeated ambiguity without an explicit denial escalates: safety-first.
    if (assessment.status === "needs_attention" && inSafetyReview) {
      await markCrisis(input.sessionId);
      return crisisReply(context);
    }

    // A normal-looking message only resumes the flow when the user clearly
    // says they are safe. A topic change never dismisses the review.
    const mayResume =
      inSafetyReview &&
      assessment.status === "normal" &&
      explicitlySafe;

    if (!mayResume) {
      return safetyClarification(input.sessionId, context, input.message);
    }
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

  const raw = await generateReply(
    nextContext,
    signals,
    history,
    input.message
  );

  const finalised = finaliseReply(raw, nextContext);

  nextContext.lastQuestion = finalised.question;
  nextContext.askedQuestions = finalised.askedQuestions;
  nextContext.unansweredQuestions = finalised.question
    ? [finalised.question]
    : [];
  nextContext.safetyStatus = "normal";

  if (!nextContext.summary) {
    nextContext.summary = buildReflectionSummary([
      ...previousUserMessages,
      input.message,
    ]);
  }

  // Persist the turn only after the provider succeeded. A failed provider call
  // throws before this point, leaving the session exactly as it was so the user
  // can retry the same message without duplicating or losing context (§34).
  await appendMessage(input.sessionId, {
    role: "user",
    content: input.message,
  });
  await appendMessage(input.sessionId, {
    role: "assistant",
    content: finalised.reply,
  });
  await updateConsultationContext(input.sessionId, nextContext);

  return {
    message: finalised.reply,
    consultation: toConsultationTurn(nextContext, nextActionFor(nextContext)),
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

  // A safety clarification cannot be skipped: /continue does not advance the
  // ordinary flow until the user has explicitly said they are safe.
  if (context.safetyStatus === "needs_attention") {
    return {
      consultation: toConsultationTurn(context, "clarify_safety"),
      safety: { status: "needs_attention" },
      message: buildSafetyClarificationReply().reply,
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
