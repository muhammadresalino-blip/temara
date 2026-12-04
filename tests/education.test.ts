/**
 * Content and API contract tests for the education module (API.md §8).
 *
 * These guard the real Markdown loader so a stub catalogue cannot silently
 * ship empty articles again.
 */

import { describe, it, expect } from "vitest";
import {
  getEducationArticle,
  getEducationCatalog,
  getEducationItems,
  getEducationTopics,
  loadArticle,
} from "@/lib/education";
import { EDUCATION_SLUGS } from "@/lib/education-slugs";
import { GET as educationListRoute } from "@/app/api/v1/education/route";
import { GET as educationDetailRoute } from "@/app/api/v1/education/[slug]/route";

describe("education content loader", () => {
  it("loads every Markdown article with metadata and body", () => {
    const catalog = getEducationCatalog();

    expect(catalog).toHaveLength(EDUCATION_SLUGS.length);

    for (const article of catalog) {
      expect(article.title.length).toBeGreaterThan(0);
      expect(article.lastReviewed).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(article.content.length).toBeGreaterThan(100);
      expect(article.content.startsWith("---")).toBe(false);
    }
  });

  it("returns the real body for a known slug", () => {
    const article = getEducationArticle("stres");

    expect(article).not.toBeNull();
    expect(article?.title).toBe("Pengelolaan Stres Dasar");
    expect(article?.content).toContain("## Apa Itu Stres?");
  });

  it("rejects unknown and traversal slugs", () => {
    expect(getEducationArticle("tidak-ada")).toBeNull();
    expect(getEducationArticle("../package")).toBeNull();
    expect(loadArticle("../../etc/passwd")).toBeNull();
  });

  it("gives every search topic a real title, summary, and keywords", () => {
    const topics = getEducationTopics();

    expect(topics).toHaveLength(EDUCATION_SLUGS.length);

    for (const topic of topics) {
      expect(topic.title.length).toBeGreaterThan(0);
      expect(topic.summary.length).toBeGreaterThan(0);
      expect(topic.keywords.length).toBeGreaterThan(0);
    }
  });

  it("does not publish unverified crisis numbers", () => {
    for (const article of getEducationCatalog()) {
      expect(article.content).not.toMatch(/\b(119|112)\b/);
    }
  });
});

describe("education API", () => {
  it("lists the catalogue in the API.md shape", async () => {
    const response = await educationListRoute();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.items).toHaveLength(EDUCATION_SLUGS.length);
    expect(data.items[0]).toEqual({
      id: expect.any(String),
      title: expect.any(String),
      summary: expect.any(String),
      slug: expect.any(String),
    });
  });

  it("returns a full article by slug", async () => {
    const response = await educationDetailRoute(
      new Request("http://localhost/api/v1/education/stres"),
      { params: Promise.resolve({ slug: "stres" }) }
    );
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.article.title).toBe("Pengelolaan Stres Dasar");
    expect(data.article.content).toContain("## Apa Itu Stres?");
    expect(data.article.category).toBe("stres");
  });

  it("returns the standard error envelope for an unknown slug", async () => {
    const response = await educationDetailRoute(
      new Request("http://localhost/api/v1/education/tidak-ada"),
      { params: Promise.resolve({ slug: "tidak-ada" }) }
    );
    const data = await response.json();

    expect(response.status).toBe(404);
    expect(data.error.code).toBe("NOT_FOUND");
    expect(typeof data.requestId).toBe("string");
  });

  it("keeps the catalogue available without an AI provider", () => {
    // The loader only reads local files; no provider import is involved.
    expect(getEducationItems().every((item) => item.summary.length > 0)).toBe(
      true
    );
  });
});
