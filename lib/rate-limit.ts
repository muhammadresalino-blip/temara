/**
 * Rate limiting module.
 *
 * Per DEPLOYMENT.md and Security.md:
 * - Rate limit per IP/session with a policy that collects as little identity as
 *   possible (an opaque IP + session key, no cookies beyond that).
 * - Body size limit, message length limit, message count limit, and provider
 *   timeout are enforced elsewhere.
 * - Standard errors: 429 RATE_LIMITED.
 *
 * The counter lives in the same Redis-compatible store as the sessions when
 * `SESSION_STORE_URL` is set, so limits are shared across instances. Without
 * it, the process-local adapter keeps the single-instance MVP working.
 */

import { getConfig } from "@/infrastructure/config/env";
import type { RedisClient } from "@/infrastructure/storage/redis-client";
import { createRedisClientFromConfig } from "@/infrastructure/storage/redis-factory";

const KEY_PREFIX = "temara:ratelimit:";

export interface RateLimitResult {
  limited: boolean;
  remaining: number;
  resetAt: number;
}

interface RateLimitStore {
  hit(
    key: string,
    windowMs: number,
    now: number
  ): Promise<{ count: number; resetAt: number }>;
  reset(key: string): Promise<void>;
}

/** Process-local counter for a single instance (development and tests). */
export class MemoryRateLimitStore implements RateLimitStore {
  private readonly entries = new Map<
    string,
    { count: number; resetAt: number }
  >();

  async hit(
    key: string,
    windowMs: number,
    now: number
  ): Promise<{ count: number; resetAt: number }> {
    const entry = this.entries.get(key);

    if (!entry || now >= entry.resetAt) {
      const fresh = { count: 1, resetAt: now + windowMs };
      this.entries.set(key, fresh);
      return fresh;
    }

    entry.count += 1;
    return entry;
  }

  async reset(key: string): Promise<void> {
    this.entries.delete(key);
  }
}

/**
 * Shared counter backed by Redis. `INCR` is atomic across instances; the TTL is
 * attached on the first hit of a window and repaired if it is ever missing.
 */
export class RedisRateLimitStore implements RateLimitStore {
  constructor(private readonly client: RedisClient) {}

  async hit(
    key: string,
    windowMs: number,
    now: number
  ): Promise<{ count: number; resetAt: number }> {
    const count = await this.client.incr(key);
    const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));

    if (count === 1) {
      await this.client.expire(key, windowSeconds);
    }

    let ttl = await this.client.ttl(key);
    if (ttl < 0) {
      await this.client.expire(key, windowSeconds);
      ttl = windowSeconds;
    }

    return { count, resetAt: now + ttl * 1000 };
  }

  async reset(key: string): Promise<void> {
    await this.client.del(key);
  }
}

let store: RateLimitStore | undefined;

function db(): RateLimitStore {
  if (!store) {
    const client = createRedisClientFromConfig();
    store = client
      ? new RedisRateLimitStore(client)
      : new MemoryRateLimitStore();
  }
  return store;
}

/** Test helper: forget the chosen adapter so the next call re-reads config. */
export function resetRateLimitStoreForTests(): void {
  store = undefined;
}

/**
 * Get the client's rate limit key.
 * Per Security.md: per IP/session, not collecting more identity than necessary.
 *
 * In production behind a proxy (Cloudflare, Vercel), `getClientIp` resolves the
 * forwarded address; this key never leaves the server.
 */
function getRateLimitKey(ip: string, sessionId?: string): string {
  return sessionId ? `${ip}:${sessionId}` : ip;
}

/**
 * Check and increment the client's counter.
 * Returns `{ limited, remaining, resetAt }`; callers map `limited` to a 429
 * with a `retry-after` header.
 */
export async function checkRateLimit(
  ip: string,
  sessionId?: string
): Promise<RateLimitResult> {
  const {
    rateLimitMax: RATE_LIMIT_MAX_REQUESTS,
    rateLimitWindowMs: RATE_LIMIT_WINDOW_MS,
  } = getConfig();

  const now = Date.now();
  const { count, resetAt } = await db().hit(
    `${KEY_PREFIX}${getRateLimitKey(ip, sessionId)}`,
    RATE_LIMIT_WINDOW_MS,
    now
  );

  return {
    limited: count >= RATE_LIMIT_MAX_REQUESTS,
    remaining: Math.max(0, RATE_LIMIT_MAX_REQUESTS - count),
    resetAt,
  };
}

/** Reset a counter (used on session end). */
export async function resetRateLimit(
  ip: string,
  sessionId?: string
): Promise<void> {
  await db().reset(`${KEY_PREFIX}${getRateLimitKey(ip, sessionId)}`);
}
