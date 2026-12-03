/**
 * Rate limiting module.
 * 
 * Per DEPLOYMENT.md and Security.md:
 * - Rate limit per IP/session with policy that doesn't collect more identity than necessary
 * - Body size limit, message length limit, message count limit, and provider timeout
 * - Standard errors: 429 RATE_LIMITED
 * 
 * Config from DEPLOYMENT.md .env.example:
 * - RATE_LIMIT_WINDOW_SECONDS=60
 * - RATE_LIMIT_MAX_REQUESTS=10
 */

import { getConfig } from "@/infrastructure/config/env";

// Window and limit are read from infrastructure/config/env.ts per call so
// tests and deployments can configure them without reloading the module.

// In-memory rate limit store (MVP only)
// For production, use Redis or equivalent with proper expiration
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

/**
 * Get the client's rate limit key.
 * Per Security.md: per IP/session, not collecting more identity than necessary.
 * We use IP address as the key for anonymous flow.
 * 
 * In production with proxy (e.g., Cloudflare, Vercel),
 * the real IP should be extracted from X-Forwarded-For with proper trust.
 */
function getRateLimitKey(ip: string, sessionId?: string): string {
  // Per anonymous flow: use IP primarily, session secondarily
  // If session exists, include it to prevent circumvention
  if (sessionId) {
    return `${ip}:${sessionId}`;
  }
  return ip;
}

/**
 * Check if the client is rate-limited.
 * Per DEPLOYMENT.md: rate limiting and body-size limits enabled.
 * Returns { limited, remaining, resetAt }
 */
export function checkRateLimit(
  ip: string,
  sessionId?: string
): {
  limited: boolean;
  remaining: number;
  resetAt: number;
} {
  const {
    rateLimitMax: RATE_LIMIT_MAX_REQUESTS,
    rateLimitWindowMs: RATE_LIMIT_WINDOW_MS,
  } = getConfig();
  const key = getRateLimitKey(ip, sessionId);
  const now = Date.now();

  const entry = rateLimitStore.get(key);

  if (!entry) {
    // First request - create entry
    rateLimitStore.set(key, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return {
      limited: false,
      remaining: RATE_LIMIT_MAX_REQUESTS - 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    };
  }

  // Check if window has reset
  if (now >= entry.resetAt) {
    // Window reset - start fresh
    rateLimitStore.set(key, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return {
      limited: false,
      remaining: RATE_LIMIT_MAX_REQUESTS - 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    };
  }

  // Increment count within window
  entry.count++;
  const remaining = Math.max(0, RATE_LIMIT_MAX_REQUESTS - entry.count);

  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    return {
      limited: true,
      remaining: 0,
      resetAt: entry.resetAt,
    };
  }

  return {
    limited: false,
    remaining,
    resetAt: entry.resetAt,
  };
}

/**
 * Reset a rate limit entry (used internally or on session end).
 */
export function resetRateLimit(ip: string, sessionId?: string): void {
  const key = getRateLimitKey(ip, sessionId);
  rateLimitStore.delete(key);
}
