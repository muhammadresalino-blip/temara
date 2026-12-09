import { describe, expect, it } from "vitest";
import {
  buildLocalAISystemPrompt,
  detectLocalCrisis,
  LOCAL_CRISIS_REPLY,
  selectLocalKnowledge,
  type LocalKnowledgeEntry,
} from "@/lib/local-ai-knowledge";

const entries: LocalKnowledgeEntry[] = [
  {
    slug: "tidur",
    title: "Higiene Tidur yang Sehat (Sleep Hygiene)",
    excerpt:
      "Higiene tidur merujuk pada praktik dan kebiasaan yang membantu tidur berkualitas.",
    keywords: ["tidur", "insomnia", "pola"],
  },
  {
    slug: "stres",
    title: "Pengelolaan Stres Dasar",
    excerpt:
      "Stres adalah respons tubuh terhadap tuntutan yang datang dari luar atau dalam.",
    keywords: ["stres", "anxiety", "pressure"],
  },
  {
    slug: "mencari-bantuan",
    title: "Mencari Bantuan",
    excerpt: "Materi tentang sumber daya bantuan profesional.",
    keywords: ["bantuan", "psikolog"],
  },
];

describe("selectLocalKnowledge", () => {
  it("matches a sleep message to the sleep article", () => {
    const result = selectLocalKnowledge("aku sulit tidur beberapa hari ini", entries);

    expect(result?.slug).toBe("tidur");
  });

  it("matches a work-stress message to the stress article", () => {
    const result = selectLocalKnowledge("aku stres karena kerjaan", entries);

    expect(result?.slug).toBe("stres");
  });

  it("never selects the unverified crisis article", () => {
    const result = selectLocalKnowledge(
      "aku butuh bantuan psikolog dan nomor darurat",
      entries
    );

    expect(result?.slug).not.toBe("mencari-bantuan");
  });

  it("returns null for unrelated text", () => {
    expect(selectLocalKnowledge("zzz qqq xxx", entries)).toBeNull();
  });
});

describe("detectLocalCrisis", () => {
  it.each([
    "aku mau bunuh diri",
    "pengen mati aja",
    "aku sudah menyakiti diri",
    "capek hidup",
  ])("blocks risky message: %s", (message) => {
    expect(detectLocalCrisis(message)).toBe(true);
  });

  it("does not block ordinary exhaustion", () => {
    expect(detectLocalCrisis("aku capek kerja dan kurang tidur")).toBe(false);
    expect(detectLocalCrisis("aku sedih kehilangan kakek")).toBe(false);
  });

  it("keeps the crisis reply free of invented phone numbers", () => {
    expect(LOCAL_CRISIS_REPLY).not.toMatch(/\b\d{2,4}\b/);
    expect(LOCAL_CRISIS_REPLY).toContain("layanan darurat setempat");
  });
});

describe("buildLocalAISystemPrompt", () => {
  it("always carries the safety rules", () => {
    const prompt = buildLocalAISystemPrompt(null);

    expect(prompt).toContain("Jangan memberi diagnosis");
    expect(prompt).toContain("Jangan mengarang nomor telepon");
    expect(prompt).toContain("bahasa Indonesia");
  });

  it("adds the chosen article and its path", () => {
    const prompt = buildLocalAISystemPrompt(entries[0]);

    expect(prompt).toContain("Higiene Tidur");
    expect(prompt).toContain("/education/tidur");
    expect(prompt).toContain("Jangan menambahkan fakta");
  });
});
