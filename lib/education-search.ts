/**
 * Pure search helpers for the education catalogue (PRD.md §16 S2/S3).
 *
 * The catalogue is small today but grows over time, so the
 * matching logic lives here, separate from the React component, and is covered
 * by unit tests.
 */

export type SearchableTopic = {
  slug: string;
  title: string;
  summary: string;
  keywords?: readonly string[];
};

/** Daftar lengkap topik edukasi yang tersedia di search. */
export const EDUCATION_CATEGORIES = [
  { slug: "stres", title: "Pengelolaan Stres", summary: "Materi tentang stres dan teknik pengelolanya.", keywords: ["stres", "cemas", "kecemasan", "panik", "anxiety", "pressure"] },
  { slug: "tidur", title: "Higiene Tidur", summary: "Materi tentang tidur yang sehat.", keywords: ["tidur", "insomnia", "lelah", "istirahat", "pola"] },
  { slug: "emosi", title: "Mengenali Emosi", summary: "Materi tentang pengenalan dan pengelolaan emosi.", keywords: ["emosi", "sedih", "marah", "takut", "mood", "feeling"] },
  { slug: "relasi", title: "Berkembang Relasi", summary: "Materi tentang hubungan dengan orang lain.", keywords: ["relasi", "hubungan", "keluarga", "pasangan", "batasan", "sosial"] },
  { slug: "mencari-bantuan", title: "Mencari Bantuan", summary: "Materi tentang sumber daya bantuan profesional.", keywords: ["mencari bantuan", "psikolog", "profesi"] },
  { slug: "kebiasaan-sehat", title: "Kebiasaan Sehat", summary: "Materi tentang kebiasaan dan rutinitas sehat.", keywords: ["kebiasaan", "self-care", "rutinitas", "olahraga"] },
];

/**
 * Lowercases, strips diacritics, and reduces punctuation to single spaces so
 * "Self-Care", "self care", and "SELF‑CARE" all match the same entry.
 */
export function normalizeText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Returns topics that contain every word of the query (AND semantics), matching
 * against title, summary, and keywords. An empty query returns every topic in
 * its original order.
 */
export function filterEducationTopics<T extends SearchableTopic>(
  topics: readonly T[],
  query: string
): T[] {
  const terms = normalizeText(query).split(" ").filter(Boolean);
  if (terms.length === 0) return [...topics];

  return topics.filter((topic) => {
    const haystack = normalizeText(
      [topic.title, topic.summary, ...(topic.keywords ?? [])].join(" ")
    );
    return terms.every((term) => haystack.includes(term));
  });
}
