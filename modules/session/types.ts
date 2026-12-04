/**
 * Session domain types shared by the service, the store adapters, and routes.
 * See Architecture.md §10 and Security.md §3.
 */

import type { ConsultationContext } from "@/modules/consultation/types";

export type StoredMessage = {
  role: "user" | "assistant";
  content: string;
};

export interface AnonymousSession {
  /** Opaque credential; never rendered, logged, or placed in a URL. */
  id: string;
  createdAt: number;
  lastActivityAt: number;
  absoluteExpiresAt: number;
  /** Once true, stays true for the rest of the session. */
  crisis: boolean;
  messages: StoredMessage[];
  /** Soft guided-consultation state; never contains the raw transcript. */
  consultation: ConsultationContext;
}

export interface SessionTimeRemaining {
  idleSeconds: number;
  absoluteSeconds: number;
}

export interface SessionValidation {
  valid: boolean;
  sessionData?: AnonymousSession;
  shouldExpire: boolean;
  timeRemaining: SessionTimeRemaining;
}

/**
 * Temporary store contract. The in-memory adapter is used for the MVP; the
 * Redis adapter (Milestone 10) implements the same interface.
 */
export interface SessionStore {
  create(session: AnonymousSession, ttlSeconds: number): Promise<void>;
  get(sessionId: string): Promise<AnonymousSession | null>;
  update(
    sessionId: string,
    session: AnonymousSession,
    ttlSeconds: number
  ): Promise<void>;
  delete(sessionId: string): Promise<void>;
  /** Removes sessions that exceeded the idle or absolute lifetime. */
  cleanupExpired(now: number, idleTtlMs: number): Promise<number>;
  /** Liveness probe for health checks; adapters may omit it. */
  ping?(): Promise<boolean>;
}
