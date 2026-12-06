import type { AnonymousSession, SessionStore } from "./types";

/** Defensive copy so callers cannot mutate the stored object by reference. */
function cloneSession(session: AnonymousSession): AnonymousSession {
  return {
    ...session,
    messages: session.messages.map((message) => ({ ...message })),
    consultation: {
      ...session.consultation,
      knownFacts: [...session.consultation.knownFacts],
      userNeeds: [...session.consultation.userNeeds],
      exploredTopics: [...session.consultation.exploredTopics],
      unansweredQuestions: [...session.consultation.unansweredQuestions],
      askedQuestions: [...session.consultation.askedQuestions],
    },
  };
}

/**
 * In-memory session store for the MVP and tests.
 *
 * This is process-local: a restart clears all sessions and multiple instances
 * do not share state. Replace it with the Redis adapter before running more
 * than one instance (Security.md §6, Agend.md Milestone 10).
 */
export class MemorySessionStore implements SessionStore {
  private readonly sessions = new Map<string, AnonymousSession>();

  async create(session: AnonymousSession): Promise<void> {
    this.sessions.set(session.id, cloneSession(session));
  }

  async get(sessionId: string): Promise<AnonymousSession | null> {
    const session = this.sessions.get(sessionId);
    return session ? cloneSession(session) : null;
  }

  async update(
    sessionId: string,
    session: AnonymousSession
  ): Promise<void> {
    if (!this.sessions.has(sessionId)) return;
    this.sessions.set(sessionId, cloneSession(session));
  }

  async delete(sessionId: string): Promise<void> {
    this.sessions.delete(sessionId);
  }

  async cleanupExpired(now: number, idleTtlMs: number): Promise<number> {
    let cleaned = 0;

    for (const [sessionId, session] of this.sessions) {
      const idleExpired = now - session.lastActivityAt > idleTtlMs;
      if (session.absoluteExpiresAt <= now || idleExpired) {
        this.sessions.delete(sessionId);
        cleaned += 1;
      }
    }

    return cleaned;
  }

  async ping(): Promise<boolean> {
    return true;
  }
}
