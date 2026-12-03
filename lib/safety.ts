/**
 * Compatibility entry point for the safety module.
 *
 * The implementation lives in `modules/safety/service.ts`. Existing imports
 * keep working while routes and tests migrate.
 */
export {
  addVerifiedCrisisResource,
  analyzeOutputSafety,
  buildCrisisReply,
  detectCrisis,
  detectPromptInjection,
  filterAIOutput,
  findUnsafeOutput,
  getVerifiedCrisisResources,
  parseCrisisResourceLedger,
} from "@/modules/safety/service";

export type { OutputSafetyIssue, VerifiedResource } from "@/modules/safety/service";
