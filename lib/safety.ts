/**
 * Compatibility entry point for the safety module.
 *
 * The implementation lives in `modules/safety/service.ts`. Existing imports
 * keep working while routes and tests migrate.
 */
export {
  addVerifiedCrisisResource,
  analyzeOutputSafety,
  assessSafety,
  buildCrisisReply,
  buildSafetyClarificationReply,
  detectCrisis,
  detectPromptInjection,
  filterAIOutput,
  findUnsafeOutput,
  getVerifiedCrisisResources,
  isExplicitSafetyDenial,
  parseCrisisResourceLedger,
} from "@/modules/safety/service";

export type {
  OutputSafetyIssue,
  SafetyAssessment,
  SafetyStatus,
  VerifiedResource,
} from "@/modules/safety/service";
