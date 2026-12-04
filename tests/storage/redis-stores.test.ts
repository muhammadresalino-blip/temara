/**
 * Unit tests for the shared-store adapters (D7).
 *
 * A fake Redis client implements the same tiny command surface as the Upstash
 * REST client, so these tests cover the store logic without network access.
 */

import { describe, expect, it } from "vitest";
import type { RedisClient } from "@/infrastructure/storage/redis-client";
import { RedisSessionStore } from "@/modules/session/redis-store";
import { MemoryRateLimitStore, RedisRateLimitStore } from "@/lib/rate-limit";
import type { AnonymousSession } from "@/modules/session/types";
import { createInitialConsultationContext } from "@/modules/consultation/types";

class FakeRedis implements RedisClient {
  private readonly values = new Map<
    string,
    { value: string; expiresAt: number | null }
  >();
  private clock = 0;

  advance(ms: number): void {
    this.clock += ms;
  }

  private alive(key: string): { value: string; expiresAt: number | null } | null {
    const entry = this.values.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= this.clock) {
      this.values.delete(key);
      return null;
    }
    return entry;
  }

  async get(key: string): Promise<string | null> {
    return this.alive(key)?.value ?? null;
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    this.values.set(key, {
      value,
      expiresAt: this.clock + ttlSeconds * 1000,
    });
  }

  async del(key: string): Promise<void> {
    this.values.delete(key);
  }

  async incr(key: string): Promise<number> {
    const entry = this.alive(key);
    const next = Number(entry?.value ?? 0) + 1;
    this.values.set(key, {
      value: String(next),
      expiresAt: entry?.expiresAt ?? null,
    });
    return next;
  }

  async expire(key: string, ttlSeconds: number): Promise<void> {
    const entry = this.values.get(key);
    if (!entry) return;
    entry.expiresAt = this.clock + ttlSeconds * 1000;
  }

  async ttl(key: string): Promise<number> {
    const entry = this.alive(key);
    if (!entry) return -2;
    if (entry.expiresAt === null) return -1;
    return Math.ceil((entry.expiresAt - this.clock) / 1000);
  }

  async scan(pattern: string): Promise<string[]> {
    const prefix = pattern.replace(/\*$/, "");
    return [...this.values.keys()].filter(
      (key) => key.startsWith(prefix) && this.alive(key) !== null
    );
  }

  async ping(): Promise<boolean> {
    return true;
  }
}

function makeSession(id: string, now: number): AnonymousSession {
  return {
    id,
    createdAt: now,
    lastActivityAt: now,
    absoluteExpiresAt: now + 60_000,
    crisis: false,
    messages: [],
    consultation: createInitialConsultationContext(),
  };
}

describe("RedisSessionStore", () => {
  it("round-trips a session and keeps a defensive copy", async () => {
    const client = new FakeRedis();
    const store = new RedisSessionStore(client);
    const session = makeSession("abc", 0);

    await store.create(session, 60);
    const loaded = await store.get("abc");

    expect(loaded).toEqual(session);
    loaded!.messages.push({ role: "user", content: "halo" });
    expect((await store.get("abc"))!.messages).toHaveLength(0);
  });

  it("updates and deletes a session", async () => {
    const client = new FakeRedis();
    const store = new RedisSessionStore(client);
    const session = makeSession("abc", 0);

    await store.create(session, 60);
    await store.update("abc", { ...session, crisis: true }, 60);
    expect((await store.get("abc"))?.crisis).toBe(true);

    await store.delete("abc");
    expect(await store.get("abc")).toBeNull();
  });

  it("returns null for malformed payloads", async () => {
    const client = new FakeRedis();
    const store = new RedisSessionStore(client);

    await client.set("temara:session:broken", "{not json", 60);

    expect(await store.get("broken")).toBeNull();
  });

  it("honours the absolute TTL", async () => {
    const client = new FakeRedis();
    const store = new RedisSessionStore(client);

    await store.create(makeSession("abc", 0), 60);
    client.advance(60_000);

    expect(await store.get("abc")).toBeNull();
  });

  it("cleans idle, absolute, and malformed entries", async () => {
    const client = new FakeRedis();
    const store = new RedisSessionStore(client);

    await store.create(makeSession("fresh", 10_000), 120);
    await store.create(makeSession("idle", 0), 120);
    await client.set("temara:session:broken", "[]", 120);

    const cleaned = await store.cleanupExpired(40_000, 30_000);

    expect(cleaned).toBe(2);
    expect(await store.get("fresh")).not.toBeNull();
    expect(await store.get("idle")).toBeNull();
    expect(await store.get("broken")).toBeNull();
  });
});

describe("RedisRateLimitStore", () => {
  it("increments atomically and sets the window TTL once", async () => {
    const client = new FakeRedis();
    const store = new RedisRateLimitStore(client);

    const first = await store.hit("key", 60_000, 0);
    const second = await store.hit("key", 60_000, 0);

    expect(first.count).toBe(1);
    expect(second.count).toBe(2);
    expect(first.resetAt).toBe(60_000);
    expect(await client.ttl("key")).toBe(60);
  });

  it("starts a new window after the TTL elapses", async () => {
    const client = new FakeRedis();
    const store = new RedisRateLimitStore(client);

    await store.hit("key", 60_000, 0);
    await store.hit("key", 60_000, 0);
    client.advance(60_000);

    expect((await store.hit("key", 60_000, 60_000)).count).toBe(1);
  });

  it("resets a key", async () => {
    const client = new FakeRedis();
    const store = new RedisRateLimitStore(client);

    await store.hit("key", 60_000, 0);
    await store.reset("key");

    expect((await store.hit("key", 60_000, 0)).count).toBe(1);
  });
});

describe("store health probes", () => {
  it("pings the shared client", async () => {
    const client = new FakeRedis();
    const store = new RedisSessionStore(client);

    expect(await store.ping()).toBe(true);
  });
});

describe("MemoryRateLimitStore", () => {
  it("resets the counter when the window expires", async () => {
    const store = new MemoryRateLimitStore();

    expect((await store.hit("key", 1_000, 0)).count).toBe(1);
    expect((await store.hit("key", 1_000, 500)).count).toBe(2);
    expect((await store.hit("key", 1_000, 1_000)).count).toBe(1);
  });
});
