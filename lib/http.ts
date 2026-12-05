import { getConfig } from "@/infrastructure/config/env";

/**
 * Small HTTP helpers shared by the API routes.
 *
 * These helpers intentionally avoid logging request bodies, headers that may
 * carry content, or any sensitive payload (see Security.md).
 */

export const SESSION_COOKIE = "temara_session";

/** Error codes from Architecture.md §13 plus the transport-level codes. */
export type AppErrorCode =
  | "SESSION_NOT_FOUND"
  | "SESSION_EXPIRED"
  | "CONSENT_REQUIRED"
  | "RATE_LIMITED"
  | "INVALID_REQUEST"
  | "PAYLOAD_TOO_LARGE"
  | "NOT_FOUND"
  | "AI_PROVIDER_UNAVAILABLE"
  | "AI_TIMEOUT"
  | "OUTPUT_INVALID"
  | "SAFETY_FLOW_ACTIVE"
  | "ACTION_PLAN_NOT_READY"
  | "INTERNAL_ERROR";

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,128}$/;

/**
 * Returns a traceable request ID. A well-formed client header is reused so
 * logs can be correlated; anything else gets a fresh random UUID.
 */
export function getRequestId(request: Request): string {
  const provided = request.headers.get("x-request-id")?.trim();
  if (provided && REQUEST_ID_PATTERN.test(provided)) {
    return provided;
  }
  return crypto.randomUUID();
}

/**
 * Standard error envelope (API.md §1):
 * `{ error: { code, message }, requestId }`.
 * Never includes stack traces or internal details.
 */
export function jsonError(
  request: Request,
  code: AppErrorCode,
  message: string,
  status: number,
  headers: Record<string, string> = {}
): Response {
  return new Response(
    JSON.stringify({
      error: { code, message },
      requestId: getRequestId(request),
    }),
    {
      status,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        ...headers,
      },
    }
  );
}

export type ReadJsonResult =
  | { ok: true; data: unknown }
  | {
      ok: false;
      status: number;
      code: AppErrorCode;
      message: string;
    };

/**
 * Reads and parses a JSON body while enforcing a hard byte limit.
 *
 * `Content-Length` is checked first (cheap rejection), then the actual encoded
 * length so chunked requests cannot bypass the limit. An empty body is allowed
 * and yields `undefined`; callers decide whether that is valid for the route.
 */
export async function readJsonBody(
  request: Request,
  maxBytes: number = getConfig().maxRequestBytes
): Promise<ReadJsonResult> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength) {
    const length = Number(declaredLength);
    if (Number.isFinite(length) && length > maxBytes) {
      return {
        ok: false,
        status: 413,
        code: "PAYLOAD_TOO_LARGE",
        message: "Ukuran permintaan melebihi batas.",
      };
    }
  }

  let text: string;
  try {
    text = await request.text();
  } catch {
    return {
      ok: false,
      status: 400,
      code: "INVALID_REQUEST",
      message: "Body permintaan tidak dapat dibaca.",
    };
  }

  if (!text.trim()) {
    return { ok: true, data: undefined };
  }

  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    return {
      ok: false,
      status: 413,
      code: "PAYLOAD_TOO_LARGE",
      message: "Ukuran permintaan melebihi batas.",
    };
  }

  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return {
      ok: false,
      status: 400,
      code: "INVALID_REQUEST",
      message: "Body permintaan harus berupa JSON yang valid.",
    };
  }
}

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
