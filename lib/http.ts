/**
 * Small HTTP helpers shared by the API routes.
 *
 * These helpers intentionally avoid logging request bodies, headers that may
 * carry content, or any sensitive payload (see Security.md).
 */

const SESSION_COOKIE = "temara_session";

/**
 * Extracts the ephemeral session token from the HttpOnly cookie.
 * The token is never placed in the URL/query string (see API.md).
 */
export function getSessionId(request: Request): string | undefined {
  const cookie = request.headers.get("cookie");
  if (!cookie) return undefined;

  for (const part of cookie.split(";")) {
    const [rawName, ...rawValue] = part.trim().split("=");
    if (rawName === SESSION_COOKIE) {
      const value = rawValue.join("=");
      return value ? decodeURIComponent(value) : undefined;
    }
  }
  return undefined;
}

/**
 * Best-effort client IP for rate limiting only.
 *
 * We do not retain IPs for analytics or profiling. In production behind a
 * trusted proxy, the left-most X-Forwarded-For value should be used according
 * to the platform's documented behaviour.
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "unknown";
}

export { SESSION_COOKIE };
