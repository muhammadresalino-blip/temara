import { getConfig } from "@/infrastructure/config/env";
import { UpstashRedisClient, type RedisClient } from "./redis-client";

/**
 * Builds the shared Redis client from server configuration.
 * Returns `null` when no shared store is configured, which keeps the in-memory
 * MVP path as the default.
 *
 * Only Redis-compatible REST endpoints are supported (for example Upstash),
 * because the application does not ship a native TCP client. A `redis://` URL
 * fails loudly instead of silently falling back to process-local memory.
 */
export function createRedisClientFromConfig(): RedisClient | null {
  const config = getConfig();

  if (!config.sessionStoreUrl) return null;

  if (!/^https?:\/\//i.test(config.sessionStoreUrl)) {
    throw new Error(
      "SESSION_STORE_URL harus berupa endpoint Redis REST (http/https), bukan redis://."
    );
  }

  return new UpstashRedisClient(
    config.sessionStoreUrl,
    config.sessionStoreToken
  );
}
