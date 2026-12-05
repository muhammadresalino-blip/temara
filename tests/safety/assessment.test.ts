/**
 * Layered safety routing (spec §8).
 *
 * Direct risk starts the crisis flow, ambiguous risk pauses for a careful
 * clarification, and ordinary distress stays in the normal consultation.
 */

import { describe, expect, it } from "vitest";
import {
  assessSafety,
  buildSafetyClarificationReply,
  isExplicitSafetyDenial,
} from "@/lib/safety";

describe("assessSafety", () => {
  it("routes direct risk indicators to crisis", () => {
    for (const phrase of [
      "aku mau bunuh diri",
      "aku pengen mati aja",
      "ingin mengakhiri semuanya",
    ]) {
      expect(assessSafety(phrase)).toMatchObject({
        status: "crisis",
        requiresCrisisFlow: true,
        reasonCode: "DIRECT_RISK_INDICATOR",
      });
    }
  });

  it("routes ambiguous risk to needs_attention, not crisis", () => {
    for (const phrase of [
      "aku tidak ada harapan",
      "semua sudah habis",
      "semua gelap",
    ]) {
      expect(assessSafety(phrase)).toMatchObject({
        status: "needs_attention",
        requiresCrisisFlow: false,
        reasonCode: "AMBIGUOUS_RISK_INDICATOR",
      });
    }
  });

  it("keeps ordinary distress normal", () => {
    for (const phrase of [
      "aku kewalahan dengan pekerjaan",
      "aku sedih hari ini",
      "susah tidur akhir-akhir ini",
      "aku cemas soal ujian",
      "aku lelah dengan rutinitas",
    ]) {
      expect(assessSafety(phrase)).toMatchObject({
        status: "normal",
        requiresCrisisFlow: false,
        reasonCode: "NO_INDICATOR",
      });
    }
  });
});

describe("isExplicitSafetyDenial", () => {
  it("accepts a clear statement that the user is safe", () => {
    for (const phrase of [
      "aku aman kok, cuma lelah",
      "saya baik-baik saja sekarang",
      "tidak ada pikiran untuk menyakiti diri",
      "bukan begitu, maksudku cuma stres kerja",
    ]) {
      expect(isExplicitSafetyDenial(phrase)).toBe(true);
    }
  });

  it("does not accept silence, a topic change, or a vague answer", () => {
    for (const phrase of [
      "pekerjaan ku sedang padat",
      "biasa aja",
      "entahlah",
      "aku masih sedih",
    ]) {
      expect(isExplicitSafetyDenial(phrase)).toBe(false);
    }
  });
});

describe("buildSafetyClarificationReply", () => {
  it("asks about immediate danger and never claims monitoring or handoff", () => {
    const reply = buildSafetyClarificationReply();

    expect(reply.status).toBe("needs_attention");
    expect(reply.showActionPlan).toBe(false);
    expect(reply.reply).toContain("bahaya langsung");
    expect(reply.reply).toContain("tidak dapat memantau");
    // No invented hotline numbers.
    expect(reply.reply).not.toMatch(/\b\d{2,4}[\s-]\d{3,4}[\s-]\d{3,4}\b/);
  });
});
