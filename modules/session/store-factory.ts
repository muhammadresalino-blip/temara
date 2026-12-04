import { createRedisClientFromConfig } from "@/infrastructure/storage/redis-factory";
import { MemorySessionStore } from "./memory-store";
import { RedisSessionStore } from "./redis-store";
import type { SessionStore } from "./types";

/**
 * Chooses the session store once at runtime:
 * - `SESSION_STORE_URL` set  → shared Redis-compatible store (multi-instance)
 * - otherwise                → in-memory store (single instance / development)
 */
export function createSessionStore(): SessionStore {
  const client = createRedisClientFromConfig();
  return client ? new RedisSessionStore(client) : new MemorySessionStore();
}
