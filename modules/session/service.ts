import { randomUUID } from "node:crypto";
import { getConfig } from "@/infrastructure/config/env";
import {
  createInitialConsultationContext,
  type ConsultationContext,
} from "@/modules/consultation/types";
import { createSessionStore } from "./store-factory";
import type {
  AnonymousSession,
  SessionStore,
  SessionValidation,
  StoredMessage,
} from "./types";

/** Bound memory and provider context (Security.md: batas jumlah pesan). */
const MAX_CONTEXT_MESSAGES = 20;

/**
 * The store is created lazily, once, on first use. Creating it at import time
 * would freeze `SESSION_STORE_URL` before tests and deployments can set it.
 */
let store: SessionStore | undefined;

function db(): SessionStore {
  if (!store) store = createSessionStore();
  return store;
}

/** Exposed for health checks and future store adapters. */
export function getSessionStore(): SessionStore {
  return db();
}

/** Test helper: forget the chosen adapter so the next call re-reads config. */
export function resetSessionStoreForTests(): void {
  store = undefined;
}

/** Cryptographically random opaque credential; contains no user data. */
export function generateSessionId(): string {
  return randomUUID();
}

function invalidSession(): SessionValidation {
  return {
    valid: false,
    shouldExpire: true,
    timeRemaining: { idleSeconds: 0, absoluteSeconds: 0 },
  };
}

function remainingTtlSeconds(absoluteExpiresAt: number, now: number): number {
  return Math.max(1, Math.ceil((absoluteExpiresAt - now) / 1000));
}

/**
 * Creates a session after consent. The credential is returned only to the
 * route handler so it can set the HttpOnly cookie; it is never serialized.
 */
export async function createSession(): Promise<{
  sessionId: string;
  expiresInSeconds: number;
  absoluteExpiresInSeconds: number;
  expiresAt: string;
}> {
  const config = getConfig();
  const now = Date.now();
  const sessionId = generateSessionId();

  const session: AnonymousSession = {
    id: sessionId,
    createdAt: now,
    lastActivityAt: now,
    absoluteExpiresAt: now + config.sessionMaxTtlMs,
    crisis: false,
    messages: [],
    consultation: createInitialConsultationContext(),
  };

  await db().create(session, config.sessionMaxTtlSeconds);

  return {
    sessionId,
    expiresInSeconds: config.sessionIdleTtlSeconds,
    absoluteExpiresInSeconds: config.sessionMaxTtlSeconds,
    expiresAt: new Date(session.absoluteExpiresAt).toISOString(),
  };
}

/**
 * Validates a credential against both lifetimes. Expired sessions are deleted
 * immediately and can never be resurrected by a later refresh.
 */
export async function validateSession(
  sessionId?: string
): Promise<SessionValidation> {
  if (!sessionId) return invalidSession();

  const session = await db().get(sessionId);
  if (!session) return invalidSession();

  const config = getConfig();
  const now = Date.now();
  const timeUntilAbsoluteExpiry = session.absoluteExpiresAt - now;
  const timeSinceLastActivity = now - session.lastActivityAt;

  if (
    timeUntilAbsoluteExpiry <= 0 ||
    timeSinceLastActivity > config.sessionIdleTtlMs
  ) {
    await db().delete(sessionId);
    return invalidSession();
  }

  return {
    valid: true,
    sessionData: session,
    shouldExpire: false,
    timeRemaining: {
      idleSeconds: Math.max(
        0,
        (config.sessionIdleTtlMs - timeSinceLastActivity) / 1000
      ),
      absoluteSeconds: Math.max(0, timeUntilAbsoluteExpiry / 1000),
    },
  };
}

/**
 * Refreshes the idle window after valid activity. It validates first, so an
 * expired credential cannot be extended, and it never exceeds the absolute
 * lifetime (Security.md §3, Business_Flow.md §6).
 */
export async function refreshSession(sessionId: string): Promise<boolean> {
  const validated = await validateSession(sessionId);
  if (!validated.valid || !validated.sessionData) return false;

  const config = getConfig();
  const session = validated.sessionData;
  const now = Date.now();
  const latestAllowedActivity = session.absoluteExpiresAt - config.sessionIdleTtlMs;

  session.lastActivityAt = Math.max(
    session.lastActivityAt,
    Math.min(now, latestAllowedActivity)
  );

  await db().update(
    sessionId,
    session,
    remainingTtlSeconds(session.absoluteExpiresAt, now)
  );

  return true;
}

/** Appends to the bounded ephemeral context without refreshing the idle TTL. */
export async function appendMessage(
  sessionId: string,
  message: StoredMessage
): Promise<void> {
  const session = await db().get(sessionId);
  if (!session) return;

  session.messages.push(message);
  if (session.messages.length > MAX_CONTEXT_MESSAGES) {
    session.messages.splice(0, session.messages.length - MAX_CONTEXT_MESSAGES);
  }

  await db().update(
    sessionId,
    session,
    remainingTtlSeconds(session.absoluteExpiresAt, Date.now())
  );
}

/** Returns a copy of the ephemeral context for provider calls. */
export async function getMessages(
  sessionId: string
): Promise<StoredMessage[]> {
  const session = await db().get(sessionId);
  return session ? session.messages.map((message) => ({ ...message })) : [];
}

/** Returns a defensive copy of the guided-consultation state. */
export async function getConsultationContext(
  sessionId: string
): Promise<ConsultationContext | null> {
  const session = await db().get(sessionId);
  if (!session) return null;

  const context = session.consultation ?? createInitialConsultationContext();
  // Sessions created before a context field was added must still load: fill
  // missing bounded lists from the initial shape instead of returning
  // `undefined` to the flow.
  const initial = createInitialConsultationContext();
  return {
    ...initial,
    ...context,
    knownFacts: [...(context.knownFacts ?? [])],
    userNeeds: [...(context.userNeeds ?? [])],
    exploredTopics: [...(context.exploredTopics ?? [])],
    unansweredQuestions: [...(context.unansweredQuestions ?? [])],
    askedQuestions: [...(context.askedQuestions ?? [])],
  };
}

export async function updateConsultationContext(
  sessionId: string,
  context: ConsultationContext
): Promise<void> {
  const session = await db().get(sessionId);
  if (!session) return;

  session.consultation = {
    ...context,
    knownFacts: [...context.knownFacts],
    userNeeds: [...context.userNeeds],
    exploredTopics: [...context.exploredTopics],
    unansweredQuestions: [...context.unansweredQuestions],
    askedQuestions: [...context.askedQuestions],
  };

  await db().update(
    sessionId,
    session,
    remainingTtlSeconds(session.absoluteExpiresAt, Date.now())
  );
}

/** Once crisis is active it stays active for the rest of the session. */
export async function markCrisis(sessionId: string): Promise<void> {
  const session = await db().get(sessionId);
  if (!session) return;

  session.crisis = true;
  const context = session.consultation ?? createInitialConsultationContext();
  session.consultation = {
    ...context,
    safetyStatus: "crisis",
    updatedAt: Date.now(),
  };

  await db().update(
    sessionId,
    session,
    remainingTtlSeconds(session.absoluteExpiresAt, Date.now())
  );
}

export async function isCrisis(sessionId: string): Promise<boolean> {
  const session = await db().get(sessionId);
  return session?.crisis === true;
}

export async function deleteSession(sessionId: string): Promise<boolean> {
  await db().delete(sessionId);
  return true;
}

/** Opportunistic cleanup of idle and absolutely expired sessions. */
export async function cleanupExpiredSessions(): Promise<number> {
  return db().cleanupExpired(Date.now(), getConfig().sessionIdleTtlMs);
}
