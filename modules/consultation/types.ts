/**
 * Guided consultation domain types (Business_Flow.md §2-3, API.md §5-6).
 *
 * The stage is a soft guide, not a forced sequence. Crisis always wins.
 */

export type ConsultationStage =
  | "opening"
  | "understanding"
  | "exploration"
  | "reflection"
  | "recommendation"
  | "action_plan"
  | "closing";

export type ConsultationNextAction =
  | "ask_open_question"
  | "ask_follow_up"
  | "reflect"
  | "offer_recommendation"
  | "offer_action_plan"
  | "clarify_safety"
  | "close"
  | "crisis";

/**
 * Product routing status. `needs_attention` pauses the ordinary flow for a
 * careful clarification; `crisis` is sticky for the rest of the session.
 */
export type ConsultationSafetyStatus = "normal" | "needs_attention" | "crisis";

export interface ConsultationContext {
  stage: ConsultationStage;
  /** Neutral paraphrase used in the reflection stage. */
  summary: string;
  /**
   * Neutral facts the user actually stated, derived only from recognised
   * topics/feelings. Bounded and never a verbatim transcript (spec §7).
   */
  knownFacts: string[];
  /** Needs the user expressed explicitly (advice, plan, correction, ...). */
  userNeeds: string[];
  exploredTopics: string[];
  /** Questions Temara asked that the user has not answered yet. */
  unansweredQuestions: string[];
  lastQuestion: string | null;
  /** Bounded history so a question is never repeated verbatim. */
  askedQuestions: string[];
  safetyStatus: ConsultationSafetyStatus;
  /** Number of user turns processed in this session. */
  userTurnCount: number;
  /** Prevents the reflection stage from looping after a correction. */
  reflectionRounds: number;
  /** Epoch ms of the last context change; ephemeral like the session. */
  updatedAt: number;
}

export const OPENING_MESSAGE =
  "Selamat datang di Temara. Kamu bisa mulai dengan menceritakan apa yang sedang kamu rasakan. Tidak perlu menyusun ceritamu dengan sempurna.";

export const INITIAL_CONSULTATION_CONTEXT: ConsultationContext = {
  stage: "opening",
  summary: "",
  knownFacts: [],
  userNeeds: [],
  exploredTopics: [],
  unansweredQuestions: [],
  lastQuestion: null,
  askedQuestions: [],
  safetyStatus: "normal",
  userTurnCount: 0,
  reflectionRounds: 0,
  updatedAt: 0,
};

export function createInitialConsultationContext(): ConsultationContext {
  return {
    ...INITIAL_CONSULTATION_CONTEXT,
    knownFacts: [],
    userNeeds: [],
    exploredTopics: [],
    unansweredQuestions: [],
    askedQuestions: [],
    updatedAt: Date.now(),
  };
}

/** Public shape returned by the API; never exposes internal summaries. */
export interface ConsultationTurn {
  stage: ConsultationStage;
  nextAction: ConsultationNextAction;
  isComplete: boolean;
  safetyStatus: ConsultationSafetyStatus;
}

export function toConsultationTurn(
  context: ConsultationContext,
  nextAction: ConsultationNextAction
): ConsultationTurn {
  return {
    stage: context.stage,
    nextAction,
    isComplete: context.stage === "closing",
    safetyStatus: context.safetyStatus,
  };
}
