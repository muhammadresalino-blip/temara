import { describe, expect, it } from "vitest";
import { getLocalAIKnowledge } from "@/modules/knowledge/local-ai-context";
import { selectLocalKnowledge } from "@/lib/local-ai-knowledge";

const PHONE = /\b(?:119|112|110|113|115|118|911)\b|\b0\d{2,3}[\s-]?\d{3,4}[\s-]?\d{3,4}\b/;

describe("getLocalAIKnowledge", () => {
  const knowledge = getLocalAIKnowledge();

  it("bundles the reviewed articles and excludes the unverified one", () => {
    const slugs = knowledge.map((entry) => entry.slug);

    expect(slugs).toContain("tidur");
    expect(slugs).toContain("stres");
    expect(slugs).not.toContain("mencari-bantuan");
  });

  it("provides usable excerpts without phone numbers", () => {
    for (const entry of knowledge) {
      expect(entry.excerpt.length).toBeGreaterThan(80);
      expect(entry.excerpt.length).toBeLessThanOrEqual(321);
      expect(entry.excerpt).not.toMatch(PHONE);
    }
  });

  it("matches the default test prompt to the stress article", () => {
    const result = selectLocalKnowledge(
      "Saya merasa cemas akhir-akhir ini.",
      knowledge
    );

    expect(result?.slug).toBe("stres");
  });

  it("matches a sleep prompt to the sleep article", () => {
    const result = selectLocalKnowledge(
      "sulit tidur beberapa hari ini",
      knowledge
    );

    expect(result?.slug).toBe("tidur");
  });

  it("matches a relationship prompt to the relationship article", () => {
    const result = selectLocalKnowledge(
      "hubunganku dengan pasangan sedang renggang",
      knowledge
    );

    expect(result?.slug).toBe("relasi");
  });
});
