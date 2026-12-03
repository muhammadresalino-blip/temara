/**
 * Compatibility entry point for the session module.
 *
 * The implementation lives in `modules/session`; existing imports keep working
 * while routes migrate to `/api/v1`.
 */
export {
  appendMessage,
  cleanupExpiredSessions,
  createSession,
  deleteSession,
  generateSessionId,
  getMessages,
  getSessionStore,
  isCrisis,
  markCrisis,
  refreshSession,
  validateSession,
} from "@/modules/session/service";

export type {
  AnonymousSession,
  SessionStore,
  SessionTimeRemaining,
  SessionValidation,
  StoredMessage,
} from "@/modules/session/types";

/** @deprecated Use `AnonymousSession` from the session domain types. */
export type { AnonymousSession as SessionData } from "@/modules/session/types";
