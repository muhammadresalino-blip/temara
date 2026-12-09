/**
 * Compatibility entry point for the local knowledge retrieval module.
 *
 * The implementation lives in `modules/knowledge/retrieval.ts`. Existing
 * imports keep working while routes and tests migrate.
 */
export {
  buildKnowledgePointer,
  resetKnowledgeCacheForTests,
  searchKnowledge,
} from "@/modules/knowledge/retrieval";
export type { KnowledgeSnippet } from "@/modules/knowledge/retrieval";
