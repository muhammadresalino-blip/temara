import { readFileSync } from "node:fs";
import path from "node:path";
import { isEducationSlug } from "./education-slugs";

/**
 * Static education catalogue.
 * Content is plain Markdown in /content/education. It is public, needs no
 * session, and is served even when the AI provider is unavailable (PRD FR-001,
 * FR-007).
 */
export type EducationCategory = {
  slug: string;
  title: string;
  summary: string;
  keywords: string[];
};

export const EDUCATION_CATEGORIES: EducationCategory[] = [
  {
    slug: "stres",
    title: "Stres",
    summary:
      "Mengenali tanda stres, pemicunya, dan cara mengelolanya dengan langkah kecil.",
    keywords: ["stress", "tekanan", "burnout", "kewalahan", "deadline", "kerja", "tugas"],
  },
  {
    slug: "emosi",
    title: "Emosi",
    summary:
      "Menamai emosi yang sulit, memahami pemicunya, dan mengekspresikannya dengan sehat.",
    keywords: ["perasaan", "sedih", "marah", "takut", "cemas", "kesal", "menangis"],
  },
  {
    slug: "tidur",
    title: "Tidur",
    summary:
      "Membangun pola tidur yang lebih teratur dan kebiasaan malam yang mendukung.",
    keywords: ["insomnia", "susah tidur", "ngantuk", "begadang", "istirahat", "malam"],
  },
  {
    slug: "relasi",
    title: "Relasi",
    summary:
      "Menjaga batasan, komunikasi, dan hubungan yang sehat dengan orang lain.",
    keywords: ["hubungan", "pasangan", "teman", "keluarga", "batasan", "komunikasi", "toxic"],
  },
  {
    slug: "kebiasaan-sehat",
    title: "Kebiasaan Sehat",
    summary:
      "Rutinitas harian kecil yang mendukung kesehatan mental dan fisik.",
    keywords: ["rutinitas", "olahraga", "makan", "self-care", "perawatan diri", "kebiasaan"],
  },
  {
    slug: "mencari-bantuan",
    title: "Mencari Bantuan",
    summary:
      "Kapan dan bagaimana mencari dukungan profesional atau orang yang dipercaya.",
    keywords: ["psikolog", "psikiater", "konselor", "terapi", "bantuan", "profesional"],
  },
];

export type ArticleMeta = {
  title: string;
  category: string;
  lastReviewed: string;
};

export type LoadedArticle = {
  meta: ArticleMeta;
  content: string;
};

/**
 * Removes the small YAML frontmatter block used by the content files and
 * returns it as typed metadata, without pulling in a Markdown dependency.
 */
export function parseFrontmatter(raw: string): { meta: ArticleMeta; content: string } {
  const meta: ArticleMeta = {
    title: "",
    category: "",
    lastReviewed: "",
  };

  if (!raw.startsWith("---")) {
    return { meta, content: raw };
  }

  const end = raw.indexOf("\n---", 3);
  if (end === -1) {
    return { meta, content: raw };
  }

  const frontmatter = raw.slice(3, end);
  const content = raw.slice(end + 4).replace(/^\s*\n/, "");

  for (const line of frontmatter.split(/\r?\n/)) {
    const match = line.match(/^\s*(\w+)\s*:\s*"?([^"]*)"?\s*$/);
    if (!match) continue;
    const [, key, value] = match;
    if (key === "title") meta.title = value.trim();
    if (key === "category") meta.category = value.trim();
    if (key === "lastReviewed") meta.lastReviewed = value.trim();
  }

  return { meta, content };
}

export function isEducationCategory(slug: string): boolean {
  return isEducationSlug(slug);
}

export function loadArticle(slug: string): LoadedArticle | null {
  if (!isEducationCategory(slug)) return null;

  // Only known slugs reach the filesystem, so the path cannot be influenced by
  // arbitrary user input.
  const filePath = path.join(process.cwd(), "content", "education", `${slug}.md`);

  try {
    const raw = readFileSync(filePath, "utf8");
    const { meta, content } = parseFrontmatter(raw);

    return {
      meta: {
        title: meta.title || slug,
        category: meta.category || slug,
        lastReviewed: meta.lastReviewed,
      },
      content,
    };
  } catch {
    return null;
  }
}
