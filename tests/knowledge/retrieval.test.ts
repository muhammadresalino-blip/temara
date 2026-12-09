import { describe, expect, it } from "vitest";
import {
  buildKnowledgePointer,
  searchKnowledge,
} from "@/modules/knowledge/retrieval";

describe("searchKnowledge", () => {
  it("finds the sleep article for a sleep-related query", () => {
    const results = searchKnowledge("aku sulit tidur dan sering begadang");

    expect(results.length).toBeGreaterThan(0);
    expect(results[0].slug).toBe("tidur");
  });

  it("returns at most one snippet per article", () => {
    const results = searchKnowledge("tidur", 5);
    const slugs = results.map((result) => result.slug);

    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("never surfaces the unverified crisis article", () => {
    const results = searchKnowledge("bantuan darurat nomor telepon krisis", 5);

    expect(results.some((result) => result.slug === "mencari-bantuan")).toBe(false);
  });

  it("returns nothing for an empty query", () => {
    expect(searchKnowledge("   ")).toEqual([]);
  });

  it("does not leak phone numbers into pointers", () => {
    const pointer = buildKnowledgePointer("bantuan darurat saat panik");

    if (pointer) {
      expect(pointer).not.toMatch(/(?:^|\D)(?:119|112|110|113|115|118|911)(?:\D|$)/);
    }
  });
});

describe("buildKnowledgePointer", () => {
  it("includes the education path for a relevant topic", () => {
    const pointer = buildKnowledgePointer("sulit tidur");

    expect(pointer).toContain("/education/");
    expect(pointer).toContain("Edukasi Temara");
  });

  it("returns null when nothing is relevant", () => {
    expect(buildKnowledgePointer("zzz qqq xxx")).toBeNull();
  });
});
