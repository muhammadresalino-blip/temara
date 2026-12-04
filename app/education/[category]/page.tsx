import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "@/components/Markdown";
import EducationSearch from "@/components/EducationSearch";
import { getEducationTopics } from "@/lib/education";

// Static categories - in production these would come from the education module
const CATEGORIES = [
  { slug: "stres", title: "Pengelolaan Stres" },
  { slug: "tidur", title: "Higiene Tidur" },
  { slug: "emosi", title: "Mengenali Emosi" },
  { slug: "relasi", title: "Berkembang Relasi" },
  { slug: "mencari-bantuan", title: "Mencari Bantuan" },
  { slug: "kebiasaan-sehat", title: "Kebiasaan Sehat" },
];

export default function EducationArticlePage({
  params,
}: {
  params: { category: string };
}) {
  const { category } = params;

  // Cari kategori dari daftar statis
  const categoryData = CATEGORIES.find((c) => c.slug === category);
  if (!categoryData) {
    notFound();
  }

  // Artikel dummy berdasarkan slug
  const article = {
    id: categoryData.slug,
    title: categoryData.title,
    category: categoryData.slug,
    lastReviewed: "2024-01-15",
    content: "",
  };

  const topics = getEducationTopics();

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
          {article.title}
        </h1>
        {article.lastReviewed && (
          <p className="mt-1 text-xs text-muted-text">
            Terakhir ditinjau: {article.lastReviewed}
          </p>
        )}

        <EducationSearch topics={topics} />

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
            className="flex-1 rounded-lg bg-primary px-5 py-3 text-center font-medium text-white hover:bg-primary-hover btn-focus"
          >
            Mulai konsultasi anonim
          </Link>
          <Link
            href="/education"
            className="flex-1 rounded-lg border border-border px-5 py-3 text-center text-text hover:bg-accent-soft btn-focus"
          >
            Baca topik lain
          </Link>
        </div>
      </main>
    </div>
  );
}
