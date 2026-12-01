/**
 * Session management module.
 * 
 * - Creates cryptographically random opaque session IDs
 * - Idle TTL: 30 minutes
 * - Absolute TTL: 2 hours (7200 seconds)
 * - Session stored in HttpOnly cookie (not exposed to JS)
 * - No persistent storage - in-memory only for MVP
 * - Cleans up on session end/expire
 * 
 * Per Security.md, Architecture.md, CODEBASE.md requirements:
 * - Data minimization: no PII in session
 * - Temporary lifecycle: delete on expiry, end, or restart
 * - Multi-instance: use shared store (Redis) with TTL and encryption
 * - Do not persist to durable database, backups, or analytics
 */

type StoredMessage = { role: "user" | "assistant"; content: string };

type SessionData = {
  createdAt: number; // timestamp in ms
  lastActivityAt: number; // timestamp in ms
  absoluteExpiresAt: number; // timestamp in ms
  crisis: boolean; // once true, stays true for the session
  messages: StoredMessage[]; // ephemeral context, deleted with the session
};

// Bound memory and context size (Security.md: batas jumlah pesan).
const MAX_CONTEXT_MESSAGES = 20;

// In-memory session store (MVP only)
// For production, use Redis with TTL and encryption-in-transit
const sessions = new Map<string, SessionData>();

// Session TTL constants (per Agend.md, Architecture.md, Security.md)
const SESSION_IDLE_TTL_MS = 30 * 60 * 1000; // 30 minutes idle
const SESSION_ABSOLUTE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours absolute

/**
 * Generate a cryptographically random opaque session ID.
 * Per Security.md: session ID acak, berumur pendek, tidak mengandung informasi pengguna.
 */
export function generateSessionId(): string {
  return crypto.randomUUID(); // opaque UUID, no user information embedded
}

/**
 * Create a new session after consent.
 * Per API.md POST /api/sessions:
 * - Request: { "privacyNoticeAccepted": true }
 * - Response: { sessionId, expiresInSeconds: 1800, absoluteExpiresInSeconds: 7200 }
 * - Session token set as HttpOnly cookie
 */
export function createSession(): {
  sessionId: string;
  expiresInSeconds: number;
  absoluteExpiresInSeconds: number;
} {
  const now = Date.now();
  const sessionId = generateSessionId();
  const lastActivityAt = now;
  const absoluteExpiresAt = now + SESSION_ABSOLUTE_TTL_MS;

  const sessionData: SessionData = {
    createdAt: now,
    lastActivityAt,
    absoluteExpiresAt,
    crisis: false,
    messages: [],
  };

  sessions.set(sessionId, sessionData);

  return {
    sessionId,
    expiresInSeconds: SESSION_IDLE_TTL_MS / 1000, // 1800
    absoluteExpiresInSeconds: SESSION_ABSOLUTE_TTL_MS / 1000, // 7200
  };
}

/**
 * Validate a session and check TTL status.
 * Per Architecture.md session lifecycle:
 * - Idle TTL: 30 minutes, refreshed after valid activity
 * - Absolute TTL: 2 hours, never exceeded
 * - On expiry, delete context and reject with SESSION_EXPIRED
 * 
 * Returns { valid, sessionData, shouldExpire }
 */
export function validateSession(
  sessionId?: string
): {
  valid: boolean;
  sessionData?: SessionData;
  shouldExpire: boolean;
  timeRemaining?: {
    idleSeconds: number;
    absoluteSeconds: number;
  };
} {
  if (!sessionId) {
    return { valid: false, shouldExpire: true, timeRemaining: { idleSeconds: 0, absoluteSeconds: 0 } };
  }

  const sessionData = sessions.get(sessionId);
  if (!sessionData) {
    return { valid: false, shouldExpire: true, timeRemaining: { idleSeconds: 0, absoluteSeconds: 0 } };
  }

  const now = Date.now();
  const timeSinceLastActivity = now - sessionData.lastActivityAt;
  const timeUntilAbsoluteExpiry = sessionData.absoluteExpiresAt - now;

  // Check absolute expiry first
  if (timeUntilAbsoluteExpiry <= 0) {
    // Absolute TTL expired - delete session
    sessions.delete(sessionId);
    return {
      valid: false,
      shouldExpire: true,
      timeRemaining: { idleSeconds: 0, absoluteSeconds: 0 },
    };
  }

  // Idle TTL: a session that has been inactive past the idle window expires,
  // even if the absolute limit has not been reached (Architecture.md §4).
  if (timeSinceLastActivity > SESSION_IDLE_TTL_MS) {
    sessions.delete(sessionId);
    return {
      valid: false,
      shouldExpire: true,
      timeRemaining: { idleSeconds: 0, absoluteSeconds: 0 },
    };
  }

  const idleSecondsRemaining = Math.max(0, (SESSION_IDLE_TTL_MS - timeSinceLastActivity) / 1000);
  const absoluteSecondsRemaining = Math.max(0, timeUntilAbsoluteExpiry / 1000);

  return {
    valid: true,
    sessionData,
    shouldExpire: false,
    timeRemaining: {
      idleSeconds: idleSecondsRemaining,
      absoluteSeconds: absoluteSecondsRemaining,
    },
  };
}

/**
 * Refresh a session's idle TTL after valid activity.
 * Per Architecture.md: "Refresh idle TTL only after valid activity; never exceed absolute expiry."
 */
export function refreshSession(sessionId: string): boolean {
  const sessionData = sessions.get(sessionId);
  if (!sessionData) return false;

  const now = Date.now();
  // Update last activity, but never exceed absolute expiry
  const maxLastActivity = sessionData.absoluteExpiresAt - SESSION_IDLE_TTL_MS;
  sessionData.lastActivityAt = Math.min(now, maxLastActivity);

  return true;
}

/**
 * Appends a message to the ephemeral context.
 * Context is capped and is deleted together with the session.
 */
export function appendMessage(
  sessionId: string,
  message: StoredMessage
): void {
  const sessionData = sessions.get(sessionId);
  if (!sessionData) return;

  sessionData.messages.push(message);
  if (sessionData.messages.length > MAX_CONTEXT_MESSAGES) {
    sessionData.messages.splice(
      0,
      sessionData.messages.length - MAX_CONTEXT_MESSAGES
    );
  }
}

/** Returns a copy of the ephemeral context for provider calls. */
export function getMessages(sessionId: string): StoredMessage[] {
  return sessions.get(sessionId)?.messages.slice() ?? [];
}

/**
 * Marks a session as having entered crisis state. Once crisis is active the
 * ordinary action plan stays suppressed for the rest of the session
 * (Business Flow D, API.md invariants).
 */
export function markCrisis(sessionId: string): void {
  const sessionData = sessions.get(sessionId);
  if (sessionData) sessionData.crisis = true;
}

export function isCrisis(sessionId: string): boolean {
  return sessions.get(sessionId)?.crisis === true;
}

/**
 * Delete a session and clean up context.
 * Per API.md DELETE /api/sessions/current and Architecture.md session lifecycle:
 * - On expiry, delete context and reject further requests
 * - Clear server-side ephemeral context
 * - User warned to copy/download any plan before ending
 */
export function deleteSession(sessionId: string): boolean {
  sessions.delete(sessionId);
  return true;
}

/**
 * Bulk cleanup of expired sessions.
 * Per Architecture.md: "For multi-instance deployment, use shared ephemeral store with native TTL and a cleanup strategy."
 * 
 * Call periodically (e.g., every minute) to clean up expired sessions.
 */
export function cleanupExpiredSessions(): number {
  const now = Date.now();
  let cleaned = 0;

  for (const [sessionId, sessionData] of sessions) {
    if (sessionData.absoluteExpiresAt <= now) {
      sessions.delete(sessionId);
      cleaned++;
    }
  }

  return cleaned;
}

export type { SessionData };