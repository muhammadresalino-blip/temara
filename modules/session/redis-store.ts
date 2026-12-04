import type { AnonymousSession, SessionStore } from "./types";
import type { RedisClient } from "@/infrastructure/storage/redis-client";

const KEY_PREFIX = "temara:session:";

function sessionKey(sessionId: string): string {
  return `${KEY_PREFIX}${sessionId}`;
}

function parseSession(raw: string): AnonymousSession | null {
  try {
    const value = JSON.parse(raw) as AnonymousSession;
    if (
      typeof value?.id !== "string" ||
      typeof value.createdAt !== "number" ||
      typeof value.lastActivityAt !== "number" ||
      typeof value.absoluteExpiresAt !== "number" ||
      !Array.isArray(value.messages) ||
      typeof value.consultation !== "object"
    ) {
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

/**
 * Shared session store for multi-instance deployments (D7).
 *
 * Every session is one Redis key with the absolute lifetime as its TTL, so an
 * abandoned session disappears even if cleanup never runs. `cleanupExpired`
 * remains as a defensive sweep for idle-expired and malformed entries.
 */
export class RedisSessionStore implements SessionStore {
  constructor(private readonly client: RedisClient) {}

  async create(session: AnonymousSession, ttlSeconds: number): Promise<void> {
    await this.client.set(
      sessionKey(session.id),
      JSON.stringify(session),
      ttlSeconds
    );
  }

  async get(sessionId: string): Promise<AnonymousSession | null> {
    const raw = await this.client.get(sessionKey(sessionId));
    return raw ? parseSession(raw) : null;
  }

  async update(
    sessionId: string,
    session: AnonymousSession,
    ttlSeconds: number
  ): Promise<void> {
    await this.client.set(
      sessionKey(sessionId),
      JSON.stringify(session),
      ttlSeconds
    );
  }

  async delete(sessionId: string): Promise<void> {
    await this.client.del(sessionKey(sessionId));
  }

  async cleanupExpired(now: number, idleTtlMs: number): Promise<number> {
    const keys = await this.client.scan(`${KEY_PREFIX}*`);
    let cleaned = 0;

    for (const key of keys) {
      const raw = await this.client.get(key);
      if (!raw) continue;

      const session = parseSession(raw);
      const expired =
        session === null ||
        session.absoluteExpiresAt <= now ||
        now - session.lastActivityAt > idleTtlMs;

      if (expired) {
        await this.client.del(key);
        cleaned += 1;
      }
    }

    return cleaned;
  }

  async ping(): Promise<boolean> {
    return this.client.ping();
  }
}
