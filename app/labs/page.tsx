import type { Metadata } from "next";
import Link from "next/link";
import { LocalAIPanel } from "@/components/LocalAIPanel";
import { getLocalAIKnowledge } from "@/modules/knowledge/local-ai-context";

export const metadata: Metadata = {
  title: "Lab AI lokal — Temara",
  description:
    "Eksperimen menjalankan model bahasa kecil langsung di browser. Tanpa akun, tanpa pengiriman teks percakapan, dan terpisah dari alur konsultasi.",
  robots: {
    index: false,
    follow: true,
  },
};

/**
 * Halaman eksperimen AI lokal.
 *
 * Sengaja dipisah dari /consultation agar alur utama tetap ringan: pengunjung
 * yang hanya ingin bercerita tidak perlu mengunduh model ±750 MB.
 */
export default function LabsPage() {
  const knowledge = getLocalAIKnowledge();

  return (
    <div className="flex flex-1 justify-center bg-background px-4 py-10">
      <main id="main-content" className="w-full max-w-2xl">
        <p className="text-sm font-medium text-primary">Temara · Lab</p>
        <h1 className="mt-1 text-3xl font-semibold text-text">
          AI lokal di browser
        </h1>
        <p className="mt-2 max-w-xl text-sm text-muted-text">
          Halaman eksperimen untuk menguji model bahasa kecil langsung di
          perangkatmu. Ini terpisah dari konsultasi: tidak ada akun, tidak ada
          pengiriman teks percakapan untuk inferensi, dan tidak ada pengalihan ke
          penyedia AI eksternal.
        </p>

        <LocalAIPanel knowledge={knowledge} />

        <details className="mt-6 rounded-xl border border-border bg-surface p-5 text-sm">
          <summary className="cursor-pointer font-medium text-text">
            Konteks edukasi yang boleh dirujuk model ({knowledge.length} artikel)
          </summary>
          <p className="mt-2 text-muted-text">
            Hanya ringkasan singkat dari konten yang sudah ada di situs. Artikel
            nomor bantuan belum disertakan sampai sumbernya terverifikasi.
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-text">
            {knowledge.map((entry) => (
              <li key={entry.slug}>
                <Link
                  href={`/education/${entry.slug}`}
                  className="font-medium text-primary underline"
                >
                  {entry.title}
                </Link>
              </li>
            ))}
          </ul>
        </details>

        <p className="mt-6 rounded-lg border border-warning/40 bg-warning/5 p-4 text-sm text-text">
          <strong>Catatan:</strong> AI lokal bersifat eksperimental dan bukan
          tenaga kesehatan. Untuk percakapan dengan pengamanan penuh, gunakan{" "}
          <Link href="/consultation" className="font-medium text-primary underline">
            halaman konsultasi
          </Link>
          . Jika kamu berada dalam bahaya langsung, hubungi layanan darurat
          setempat atau orang yang kamu percaya.
        </p>

        <section
          aria-labelledby="lisensi-heading"
          className="mt-6 rounded-xl border border-border bg-surface p-5 text-sm"
        >
          <h2 id="lisensi-heading" className="font-medium text-text">
            Lisensi &amp; atribusi
          </h2>
          <p className="mt-2 text-muted-text">
            Model dasar{" "}
            <a
              href="https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary underline"
            >
              Qwen2.5-0.5B-Instruct
            </a>{" "}
            berlisensi Apache-2.0; konversi ONNX disediakan oleh{" "}
            <a
              href="https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary underline"
            >
              onnx-community
            </a>
            . Library{" "}
            <a
              href="https://github.com/huggingface/transformers.js"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary underline"
            >
              Transformers.js 3.8.1
            </a>{" "}
            juga berlisensi Apache-2.0. Temara tidak mengubah bobot model.
          </p>
        </section>

        <Link
          href="/consultation"
          className="mt-6 inline-block rounded-lg border border-border px-5 py-3 text-sm text-text hover:bg-accent-soft btn-focus"
        >
          Kembali ke konsultasi
        </Link>
      </main>
    </div>
  );
}
