/**
 * Tests for education catalogue search (PRD.md §16 S2/S3).
 */

import { describe, it, expect } from "vitest";
import { EDUCATION_CATEGORIES, filterEducationTopics, normalizeText } from "@/lib/education-search";

describe("normalizeText", () => {
  it("lowercases, strips diacritics, and collapses punctuation", () => {
    expect(normalizeText("  Self-Care  ")).toBe("self care");
    expect(normalizeText("Kécemasan!")).toBe("kecemasan");
  });
});

describe("filterEducationTopics", () => {
  it("returns every topic for an empty or whitespace query", () => {
    expect(filterEducationTopics(EDUCATION_CATEGORIES, "")).toHaveLength(EDUCATION_CATEGORIES.length);
    expect(filterEducationTopics(EDUCATION_CATEGORIES, "   ")).toHaveLength(EDUCATION_CATEGORIES.length);
  });

  it("matches the title case-insensitively", () => {
    const results = filterEducationTopics(EDUCATION_CATEGORIES, "TIDUR");
    expect(results.map((topic) => topic.slug)).toContain("tidur");
  });

  it("matches summary words", () => {
    const results = filterEducationTopics(EDUCATION_CATEGORIES, "batasan");
    expect(results.map((topic) => topic.slug)).toContain("relasi");
  });

  it("matches keywords and synonyms", () => {
    const insomnia = filterEducationTopics(EDUCATION_CATEGORIES, "insomnia");
    expect(insomnia.map((topic) => topic.slug)).toContain("tidur");

    const psikolog = filterEducationTopics(EDUCATION_CATEGORIES, "psikolog");
    expect(psikolog.map((topic) => topic.slug)).toContain("mencari-bantuan");
  });

  it("requires every word in a multi-word query", () => {
    const results = filterEducationTopics(EDUCATION_CATEGORIES, "pola tidur");
    expect(results.map((topic) => topic.slug)).toContain("tidur");
    expect(results.every((topic) => topic.slug === "tidur")).toBe(true);
  });

  it("returns no results for an unrelated query", () => {
    expect(filterEducationTopics(EDUCATION_CATEGORIES, "resep kue cokelat")).toHaveLength(0);
  });

  it("keeps the original order and does not mutate the catalogue", () => {
    const before = EDUCATION_CATEGORIES.map((topic) => topic.slug);
    filterEducationTopics(EDUCATION_CATEGORIES, "tidur");
    expect(EDUCATION_CATEGORIES.map((topic) => topic.slug)).toEqual(before);
  });

  it("tolerates punctuation in the query", () => {
    const results = filterEducationTopics(EDUCATION_CATEGORIES, "self-care");
    expect(results.map((topic) => topic.slug)).toContain("kebiasaan-sehat");
  });
});

describe("education catalogue shape", () => {
  it("gives every category searchable content", () => {
    for (const topic of EDUCATION_CATEGORIES) {
      const t = topic as { title: string; summary: string };
      expect(t.title.length).greaterThan(0);
      expect(t.summary.length).greaterThan(0);
    }
  });
});
