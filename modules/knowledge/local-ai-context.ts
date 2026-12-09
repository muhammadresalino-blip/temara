import { getEducationCatalog, getEducationTopics } from "@/lib/education";
import type { LocalKnowledgeEntry } from "@/lib/local-ai-knowledge";

/**
 * Builds the small education context that `/labs` hands to the browser model.
 *
 * This runs on the server (it reads the Markdown files) and then serialises the
 * result into the page. Only static, repo-owned text travels to the client:
 * never a user's conversation.
 */

const EXCLUDED_SLUGS = new Set(["mencari-bantuan"]);

/** Menghapus markdown dan pola nomor telepon sebelum teks masuk ke prompt. */
function sanitize(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`>#]/g, "")
    .replace(/\b(?:119|112|110|113|115|118|911)\b/g, "layanan darurat setempat")
    .replace(/\+?62[\s-]?\d{2,3}[\s-]?\d{3,4}[\s-]?\d{3,4}/g, "layanan darurat setempat")
    .replace(/\b0\d{2,3}[\s-]?\d{3,4}[\s-]?\d{3,4}\b/g, "layanan darurat setempat")
    .replace(/\s+/g, " ")
    .trim();
}

function excerpt(content: string, max = 320): string {
  const paragraphs = content
    .split(/\n{2,}/)
    .map(sanitize)
    .filter((text) => text.length >= 80 && /[.!?]/.test(text));

  const first = paragraphs[0] ?? sanitize(content);
  if (first.length <= max) return first;

  const cut = first.slice(0, max);
  const lastStop = Math.max(
    cut.lastIndexOf(". "),
    cut.lastIndexOf("! "),
    cut.lastIndexOf("? ")
  );

  return lastStop > 80 ? cut.slice(0, lastStop + 1) : `${cut.trimEnd()}…`;
}

export function getLocalAIKnowledge(): LocalKnowledgeEntry[] {
  const topics = new Map(
    getEducationTopics().map((topic) => [topic.slug, topic])
  );

  return getEducationCatalog()
    .filter((article) => !EXCLUDED_SLUGS.has(article.id))
    .map((article) => {
      const topic = topics.get(article.id);

      return {
        slug: article.id,
        title: article.title,
        excerpt: excerpt(article.content),
        keywords: topic?.keywords ?? [],
      };
    });
}
