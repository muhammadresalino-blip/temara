/**
 * Tests for education catalogue search (PRD.md §16 S2/S3).
 */

import { describe, it, expect } from "vitest";
import { EDUCATION_CATEGORIES } from "@/lib/education";
import { filterEducationTopics, normalizeText } from "@/lib/education-search";

const topics = EDUCATION_CATEGORIES;

describe("normalizeText", () => {
  it("lowercases, strips diacritics, and collapses punctuation", () => {
    expect(normalizeText("  Self-Care  ")).toBe("self care");
    expect(normalizeText("Kécemasan!")).toBe("kecemasan");
  });
});

describe("filterEducationTopics", () => {
  it("returns every topic for an empty or whitespace query", () => {
    expect(filterEducationTopics(topics, "")).toHaveLength(topics.length);
    expect(filterEducationTopics(topics, "   ")).toHaveLength(topics.length);
  });

  it("matches the title case-insensitively", () => {
    const results = filterEducationTopics(topics, "TIDUR");
    expect(results.map((topic) => topic.slug)).toContain("tidur");
  });

  it("matches summary words", () => {
    const results = filterEducationTopics(topics, "batasan");
    expect(results.map((topic) => topic.slug)).toContain("relasi");
  });

  it("matches keywords and synonyms", () => {
    const insomnia = filterEducationTopics(topics, "insomnia");
    expect(insomnia.map((topic) => topic.slug)).toContain("tidur");

    const psikolog = filterEducationTopics(topics, "psikolog");
    expect(psikolog.map((topic) => topic.slug)).toContain("mencari-bantuan");
  });

  it("requires every word in a multi-word query", () => {
    const results = filterEducationTopics(topics, "pola tidur");
    expect(results.map((topic) => topic.slug)).toContain("tidur");
    expect(results.every((topic) => topic.slug === "tidur")).toBe(true);
  });

  it("returns no results for an unrelated query", () => {
    expect(filterEducationTopics(topics, "resep kue cokelat")).toHaveLength(0);
  });

  it("keeps the original order and does not mutate the catalogue", () => {
    const before = topics.map((topic) => topic.slug);
    filterEducationTopics(topics, "tidur");
    expect(topics.map((topic) => topic.slug)).toEqual(before);
  });

  it("tolerates punctuation in the query", () => {
    const results = filterEducationTopics(topics, "self-care");
    expect(results.map((topic) => topic.slug)).toContain("kebiasaan-sehat");
  });
});

describe("education catalogue shape", () => {
  it("gives every category searchable keywords", () => {
    for (const topic of topics) {
      expect(topic.keywords.length).toBeGreaterThan(0);
      expect(topic.title.length).toBeGreaterThan(0);
      expect(topic.summary.length).toBeGreaterThan(0);
    }
  });
});
