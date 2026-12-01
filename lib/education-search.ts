/**
 * Pure search helpers for the education catalogue.
 *
 * The catalogue is small today but grows over time (PRD.md §16 S2/S3), so the
 * matching logic lives here, separate from the React component, and is covered
 * by unit tests.
 */

export type SearchableTopic = {
  title: string;
  summary: string;
  keywords?: readonly string[];
};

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
