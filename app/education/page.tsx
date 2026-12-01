import Link from "next/link";
import { EDUCATION_CATEGORIES, loadArticle } from "@/lib/education";

export default function EducationPage() {
  const categories = EDUCATION_CATEGORIES.map((category) => {
    const article = loadArticle(category.slug);
    return {
      ...category,
      lastReviewed: article?.meta.lastReviewed ?? "",
    };
  });

  return (
    <div className="flex flex-1 justify-center bg-background px-4 py-10">
      <main id="main-content" className="w-full max-w-3xl">
        <p className="text-sm font-medium text-primary">Temara</p>
        <h1 className="mt-1 text-3xl font-semibold text-text">
          Edukasi Kesehatan Mental
        </h1>
        <p className="mt-2 max-w-xl text-sm text-muted-text">
          Materi singkat yang bisa dibaca kapan saja, tanpa akun dan tanpa sesi.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <Link
              key={category.slug}
              href={`/education/${category.slug}`}
              className="group flex flex-col rounded-xl border border-border bg-surface p-5 transition-colors hover:bg-accent-soft"
            >
              <h2 className="text-lg font-semibold text-primary">
                {category.title}
              </h2>
              <p className="mt-2 flex-1 text-sm text-muted-text">
                {category.summary}
              </p>
              <span className="mt-4 text-xs text-muted-text">
                {category.lastReviewed
                  ? `Terakhir ditinjau: ${category.lastReviewed}`
                  : "Baca artikel"}
              </span>
            </Link>
          ))}
        </div>

        <p className="mt-8 rounded-lg border border-warning/40 bg-warning/5 p-4 text-sm text-text">
          <strong>Catatan:</strong> Konten ini bersifat edukatif saja dan bukan
          pengganti diagnosis atau konsultasi medis. Jika kamu berada dalam
          bahaya langsung, hubungi nomor darurat setempat (119) atau orang yang
          kamu percaya.
        </p>

        <Link
          href="/"
          className="mt-6 inline-block rounded-lg border border-border px-5 py-3 text-sm text-text hover:bg-accent-soft"
        >
          Kembali ke beranda
        </Link>
      </main>
    </div>
  );
}
