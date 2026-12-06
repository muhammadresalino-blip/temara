/**
 * Unit tests for the ephemeral session lifecycle.
 * Per PRD.md FR-12: idle TTL 30 minutes, absolute TTL 2 hours.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  createSession,
  validateSession,
  refreshSession,
  deleteSession,
  cleanupExpiredSessions,
  generateSessionId,
  markCrisis,
  isCrisis,
  appendMessage,
  getMessages,
  getConsultationContext,
  updateConsultationContext,
} from "@/lib/session";
import { createInitialConsultationContext } from "@/modules/consultation/types";

const MINUTE = 60 * 1000;

describe("ephemeral session lifecycle", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("creates a session with the documented TTLs", async () => {
    const session = await createSession();

    expect(session.expiresInSeconds).toBe(1800); // 30 minutes idle
    expect(session.absoluteExpiresInSeconds).toBe(7200); // 2 hours absolute
    expect(new Date(session.expiresAt).getTime()).toBe(
      Date.now() + 7200 * 1000
    );
    expect((await validateSession(session.sessionId)).valid).toBe(true);
  });

  it("generates unique opaque session identifiers", () => {
    const a = generateSessionId();
    const b = generateSessionId();

    expect(a).not.toBe(b);
    expect(a).toMatch(/^[0-9a-f-]{36}$/i);
    // The token must not embed user information.
    expect(a).not.toContain("user");
  });

  it("rejects missing or unknown sessions", async () => {
    expect((await validateSession()).valid).toBe(false);
    expect((await validateSession("does-not-exist")).valid).toBe(false);
  });

  it("expires after 30 minutes of inactivity", async () => {
    const { sessionId } = await createSession();

    vi.advanceTimersByTime(29 * MINUTE);
    expect((await validateSession(sessionId)).valid).toBe(true);

    vi.advanceTimersByTime(2 * MINUTE); // 31 minutes total
    expect((await validateSession(sessionId)).valid).toBe(false);
  });

  it("refreshes the idle window on valid activity", async () => {
    const { sessionId } = await createSession();

    vi.advanceTimersByTime(20 * MINUTE);
    await expect(refreshSession(sessionId)).resolves.toBe(true);

    vi.advanceTimersByTime(20 * MINUTE); // 40 min since creation, 20 min idle
    expect((await validateSession(sessionId)).valid).toBe(true);
  });

  it("does not resurrect an idle-expired session via refresh", async () => {
    const { sessionId } = await createSession();

    vi.advanceTimersByTime(31 * MINUTE);
    await expect(refreshSession(sessionId)).resolves.toBe(false);
    expect((await validateSession(sessionId)).valid).toBe(false);
  });

  it("never allows activity past the absolute expiry", async () => {
    const { sessionId } = await createSession();

    // Keep the session active every 20 minutes for over two hours.
    for (let i = 0; i < 6; i++) {
      vi.advanceTimersByTime(20 * MINUTE);
      await refreshSession(sessionId);
    }

    // 120 minutes have passed since creation.
    expect((await validateSession(sessionId)).valid).toBe(false);
  });

  it("deletes the session context immediately on end", async () => {
    const { sessionId } = await createSession();
    await appendMessage(sessionId, { role: "user", content: "halo" });

    await deleteSession(sessionId);

    expect((await validateSession(sessionId)).valid).toBe(false);
    expect(await getMessages(sessionId)).toEqual([]);
  });

  it("keeps crisis state sticky for the session", async () => {
    const { sessionId } = await createSession();

    expect(await isCrisis(sessionId)).toBe(false);
    await markCrisis(sessionId);
    expect(await isCrisis(sessionId)).toBe(true);
  });

  it("round-trips the bounded consultation context without sharing arrays", async () => {
    const { sessionId } = await createSession();
    const context = {
      ...createInitialConsultationContext(),
      stage: "exploration" as const,
      knownFacts: ["Menyebut topik pekerjaan"],
      userNeeds: ["Mencari saran praktis"],
      exploredTopics: ["pekerjaan"],
      unansweredQuestions: ["Apa yang paling berat?"],
      updatedAt: 123,
    };

    await updateConsultationContext(sessionId, context);

    const stored = await getConsultationContext(sessionId);
    expect(stored).toMatchObject({
      stage: "exploration",
      knownFacts: ["Menyebut topik pekerjaan"],
      userNeeds: ["Mencari saran praktis"],
      exploredTopics: ["pekerjaan"],
      unansweredQuestions: ["Apa yang paling berat?"],
      updatedAt: 123,
    });

    // Callers receive copies: mutating one must not change the stored context.
    stored?.knownFacts.push("mutasi lokal");
    expect((await getConsultationContext(sessionId))?.knownFacts).toEqual([
      "Menyebut topik pekerjaan",
    ]);
  });

  it("bounds the ephemeral context size", async () => {
    const { sessionId } = await createSession();

    for (let i = 0; i < 50; i++) {
      await appendMessage(sessionId, { role: "user", content: `ping ${i}` });
    }

    expect((await getMessages(sessionId)).length).toBeLessThanOrEqual(20);
  });

  it("cleans up idle and absolutely expired sessions", async () => {
    const { sessionId } = await createSession();

    vi.advanceTimersByTime(121 * MINUTE);
    expect(await cleanupExpiredSessions()).toBeGreaterThanOrEqual(1);
    expect((await validateSession(sessionId)).valid).toBe(false);
  });
});
