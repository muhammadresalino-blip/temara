import { readFileSync } from "node:fs";
import path from "node:path";
import { educationArticleSchema } from "@/schemas/education.schema";
import { EDUCATION_SLUGS, isEducationSlug } from "@/lib/education-slugs";
import { EDUCATION_CATEGORIES as SEARCH_TOPICS } from "@/lib/education-search";

/** Payload artikel edukasi. Setiap properti wajib diisi dari file Markdown. */
export type Payload = {
  id: string;
  title: string;
  category: string;
  lastReviewed: string;
  content: string;
};

/** Entri katalog untuk `GET /api/v1/education` (API.md §8). */
export type EducationItem = {
  id: string;
  title: string;
  summary: string;
  slug: string;
};

/** Topik yang dikirim ke komponen pencarian di klien. */
export type EducationTopic = {
  slug: string;
  title: string;
  summary: string;
  keywords: string[];
  lastReviewed: string;
};

const CONTENT_DIR = path.join(process.cwd(), "content", "education");

function parseFrontmatter(raw: string): {
  meta: Record<string, string>;
  content: string;
} {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw);
  if (!match) return { meta: {}, content: raw.trim() };

  const meta: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const separator = line.indexOf(":");
    if (separator === -1) continue;
    const key = line.slice(0, separator).trim();
    const value = line
      .slice(separator + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
    if (key) meta[key] = value;
  }

  return { meta, content: raw.slice(match[0].length).trim() };
}

function readArticle(slug: string): Payload | null {
  // The slug is validated before it reaches the filesystem to prevent traversal.
  if (!isEducationSlug(slug)) return null;

  try {
    const raw = readFileSync(path.join(CONTENT_DIR, `${slug}.md`), "utf8");
    const { meta, content } = parseFrontmatter(raw);

    const candidate = {
      id: slug,
      title: meta.title ?? slug,
      category: slug,
      lastReviewed: meta.lastReviewed ?? "",
      content,
    };

    const parsed = educationArticleSchema.safeParse(candidate);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Mengambil seluruh katalog artikel edukasi dari file Markdown.
 * Artikel yang tidak lolos validasi (mis. konten kosong) tidak ditampilkan.
 */
export function getEducationCatalog(): Payload[] {
  return EDUCATION_SLUGS.map((slug) => readArticle(slug)).filter(
    (article): article is Payload => article !== null
  );
}

/**
 * Katalog ringkas untuk API: id, judul, ringkasan, dan slug.
 * Isi lengkap hanya dikirim oleh endpoint detail.
 */
export function getEducationItems(): EducationItem[] {
  const summaries = new Map(
    SEARCH_TOPICS.map((topic) => [topic.slug, topic.summary])
  );

  return getEducationCatalog().map((article) => ({
    id: article.id,
    title: article.title,
    summary: summaries.get(article.id) ?? "",
    slug: article.id,
  }));
}

/**
 * Mengambil konten artikel edukasi berdasarkan slug.
 * Mengembalikan `null` untuk slug yang tidak dikenal.
 */
export function getEducationArticle(slug: string): Payload | null {
  return readArticle(slug);
}

/**
 * Muat satu artikel berdasarkan slug kategori.
 * Digunakan oleh halaman education/[category].
 */
export function loadArticle(slug: string): Payload | null {
  return getEducationArticle(slug);
}

/**
 * Menggabungkan metadata pencarian dengan judul dan tanggal tinjau dari file
 * Markdown, sehingga kartu katalog selalu mencerminkan konten asli.
 */
export function getEducationTopics(): EducationTopic[] {
  const metadata = new Map(SEARCH_TOPICS.map((topic) => [topic.slug, topic]));

  return getEducationCatalog().map((article) => {
    const meta = metadata.get(article.id);
    return {
      slug: article.id,
      title: article.title,
      summary: meta?.summary ?? "",
      keywords: [...(meta?.keywords ?? [])],
      lastReviewed: article.lastReviewed,
    };
  });
}
