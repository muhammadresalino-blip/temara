"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { filterEducationTopics } from "@/lib/education-search";

export type EducationTopic = {
  slug: string;
  title: string;
  summary: string;
  keywords: string[];
  lastReviewed: string;
};

/**
 * Client-side filter for the education catalogue. Search is local-only: no
 * query string, no request, and no analytics (PRD.md §12).
 */
export default function EducationSearch({
  topics,
}: {
  topics: EducationTopic[];
}) {
  const [query, setQuery] = useState("");

  const results = useMemo(
    () => filterEducationTopics(topics, query),
    [topics, query]
  );

  const trimmed = query.trim();
  const statusText = trimmed
    ? results.length === 0
      ? "Tidak ada topik yang cocok."
      : `${results.length} topik ditemukan.`
    : `${topics.length} topik tersedia.`;

  return (
    <div className="mt-6">
      <label htmlFor="education-search" className="block text-sm font-medium text-text">
        Cari topik edukasi
      </label>
      <input
        id="education-search"
        type="search"
        value={query}
        autoComplete="off"
        placeholder="Contoh: tidur, cemas, psikolog"
        aria-describedby="education-search-help education-search-status"
        onChange={(event) => setQuery(event.target.value)}
        className="mt-2 w-full rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text placeholder:text-muted-text"
      />

      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <p id="education-search-help" className="text-xs text-muted-text">
          Pencarian hanya berjalan di perangkatmu.
        </p>
        {trimmed && (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="text-xs font-medium text-primary underline"
          >
            Hapus pencarian
          </button>
        )}
      </div>

      <p
        id="education-search-status"
        role="status"
        aria-live="polite"
        className="mt-3 text-sm text-muted-text"
      >
        {statusText}
      </p>

      {results.length === 0 ? (
        <div className="mt-2 rounded-xl border border-border bg-surface p-6 text-sm text-text">
          <p className="font-medium">Tidak ada topik yang cocok dengan “{trimmed}”.</p>
          <p className="mt-1 text-muted-text">
            Coba kata lain seperti <em>stres</em>, <em>tidur</em>, atau{" "}
            <em>bantuan</em>.
          </p>
        </div>
      ) : (
        <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((topic) => (
            <Link
              key={topic.slug}
              href={`/education/${topic.slug}`}
              className="group flex flex-col rounded-xl border border-border bg-surface p-5 transition-colors hover:bg-accent-soft"
            >
              <h2 className="text-lg font-semibold text-primary">{topic.title}</h2>
              <p className="mt-2 flex-1 text-sm text-muted-text">{topic.summary}</p>
              <span className="mt-4 text-xs text-muted-text">
                {topic.lastReviewed
                  ? `Terakhir ditinjau: ${topic.lastReviewed}`
                  : "Baca artikel"}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
