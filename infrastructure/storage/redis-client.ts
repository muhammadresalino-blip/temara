/**
 * Minimal Redis command surface used by the session store and the rate limiter.
 *
 * The application targets Redis-compatible REST endpoints (for example Upstash)
 * so no native client or TCP socket is required. Adapters only need to
 * implement these methods, which keeps the stores easy to test with a fake.
 */
export interface RedisClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
  incr(key: string): Promise<number>;
  expire(key: string, ttlSeconds: number): Promise<void>;
  /** Remaining TTL in seconds, or -1 when the key has no expiry. */
  ttl(key: string): Promise<number>;
  /** Returns every key matching a `prefix*` pattern. */
  scan(pattern: string): Promise<string[]>;
  ping(): Promise<boolean>;
}

export type RedisCommandArg = string | number;

type UpstashResponse<T> = {
  result?: T;
  error?: string;
};

/**
 * Redis client for the Upstash REST API.
 *
 * The URL and token are read from server-only configuration. Tokens are never
 * logged and never sent to the browser.
 */
export class UpstashRedisClient implements RedisClient {
  constructor(
    private readonly url: string,
    private readonly token?: string
  ) {}

  private async command<T>(args: RedisCommandArg[]): Promise<T> {
    let response: Response;

    try {
      response = await fetch(this.url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(this.token ? { authorization: `Bearer ${this.token}` } : {}),
        },
        body: JSON.stringify(args),
        cache: "no-store",
      });
    } catch {
      throw new Error("Redis tidak dapat dihubungi.");
    }

    if (!response.ok) {
      throw new Error(`Redis menolak perintah (status ${response.status}).`);
    }

    const payload = (await response.json()) as UpstashResponse<T>;
    if (payload.error) {
      throw new Error(`Redis error: ${payload.error}`);
    }

    return payload.result as T;
  }

  get(key: string): Promise<string | null> {
    return this.command<string | null>(["GET", key]);
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    await this.command(["SET", key, value, "EX", Math.max(1, ttlSeconds)]);
  }

  async del(key: string): Promise<void> {
    await this.command(["DEL", key]);
  }

  incr(key: string): Promise<number> {
    return this.command<number>(["INCR", key]);
  }

  async expire(key: string, ttlSeconds: number): Promise<void> {
    await this.command(["EXPIRE", key, Math.max(1, ttlSeconds)]);
  }

  ttl(key: string): Promise<number> {
    return this.command<number>(["TTL", key]);
  }

  async scan(pattern: string): Promise<string[]> {
    const keys: string[] = [];
    let cursor = "0";

    do {
      const [next, batch] = await this.command<[string, string[]]>([
        "SCAN",
        cursor,
        "MATCH",
        pattern,
        "COUNT",
        100,
      ]);
      keys.push(...batch);
      cursor = next;
    } while (cursor !== "0");

    return keys;
  }

  async ping(): Promise<boolean> {
    const result = await this.command<string>(["PING"]);
    return result === "PONG";
  }
}
