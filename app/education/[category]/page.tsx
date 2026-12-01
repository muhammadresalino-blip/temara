import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "@/components/Markdown";
import {
  EDUCATION_CATEGORIES,
  loadArticle,
} from "@/lib/education";

// The article is fully static and tiny: reading `params` blocks on purpose so
// the page renders the article directly instead of an instant placeholder.
export const instant = false;

export function generateStaticParams() {
  return EDUCATION_CATEGORIES.map((category) => ({ category: category.slug }));
}

export default async function EducationArticlePage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const article = loadArticle(category);

  if (!article) {
    notFound();
  }

  return (
    <div className="flex flex-1 justify-center bg-background px-4 py-10">
      <main id="main-content" className="w-full max-w-2xl">
        <Link
          href="/education"
          className="text-sm font-medium text-primary underline"
        >
          ← Semua edukasi
        </Link>

        <h1 className="mt-4 text-3xl font-semibold text-text">
          {article.meta.title}
        </h1>
        {article.meta.lastReviewed && (
          <p className="mt-1 text-xs text-muted-text">
            Terakhir ditinjau: {article.meta.lastReviewed}
          </p>
        )}

        <article className="mt-6 rounded-xl border border-border bg-surface p-6">
          <Markdown content={article.content} />
        </article>

        <p className="mt-6 rounded-lg border border-warning/40 bg-warning/5 p-4 text-sm text-text">
          Materi ini bersifat edukatif, bukan diagnosis atau pengganti bantuan
          profesional.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/consultation"
            className="flex-1 rounded-lg bg-primary px-5 py-3 text-center font-medium text-white hover:bg-primary-hover"
          >
            Mulai konsultasi anonim
          </Link>
          <Link
            href="/education"
            className="flex-1 rounded-lg border border-border px-5 py-3 text-center text-text hover:bg-accent-soft"
          >
            Baca topik lain
          </Link>
        </div>
      </main>
    </div>
  );
}
