import type { NextResponse } from "next/server";
import { getConfig } from "@/infrastructure/config/env";
import { SESSION_COOKIE } from "./http";

/**
 * Session credential cookie (Security.md §3).
 *
 * The cookie lives for the absolute session lifetime so an active user is not
 * logged out after 30 minutes. The server still enforces the shorter idle TTL
 * on every request. The credential is HttpOnly and never exposed to JS.
 */
export function setSessionCookie(
  response: NextResponse,
  sessionId: string,
  maxAgeSeconds: number
): void {
  response.cookies.set(SESSION_COOKIE, sessionId, {
    httpOnly: true,
    secure: getConfig().isProduction,
    sameSite: "strict",
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: getConfig().isProduction,
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}
