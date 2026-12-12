import Link from "next/link";

const facts = [
  {
    term: "Tanpa akun",
    detail: "Tidak ada login, profil, atau pembayaran.",
  },
  {
    term: "Sesi sementara",
    detail:
      "Berakhir setelah 30 menit tanpa aktivitas, atau paling lama 2 jam. Kamu bisa mengakhiri sesi kapan saja.",
  },
  {
    term: "Tanpa riwayat permanen",
    detail:
      "Transkrip percakapan dan rencana tindakan tidak disimpan di database setelah sesi selesai.",
  },
  {
    term: "Diproses di server Temara",
    detail:
      "Dalam konfigurasi default, balasan disusun oleh pendamping berbasis aturan di server Temara. Tidak ada penyedia AI eksternal yang menerima pesanmu.",
  },
  {
    term: "AI lokal opsional",
    detail:
      "Eksperimen di /labs berjalan di perangkatmu setelah kamu menyetujui unduhan model. Teks percakapan tidak dikirim untuk inferensi.",
  },
  {
    term: "Jangan tulis identitasmu",
    detail:
      "Temara tidak akan menanyakan nama, alamat, nomor telepon, atau tempat kerjamu. Sebaiknya jangan kamu sebutkan juga.",
  },
];

export default function PrivacyFacts() {
  return (
    <section
      id="privasi"
      aria-labelledby="privasi-heading"
      className="border-y border-border bg-accent-soft py-16"
    >
      <div className="mx-auto w-full max-w-[1080px] px-5">
        <h2
          id="privasi-heading"
          className="max-w-[20ch] font-display text-[clamp(1.75rem,5vw,2.5rem)] font-bold leading-[1.12] tracking-tight text-text"
        >
          Sebelum mulai, ini yang perlu kamu tahu
        </h2>
        <p className="mt-3.5 max-w-[56ch] text-muted-text">
          Kami menjelaskan di awal, bukan menyembunyikannya di halaman lain.
        </p>

        <dl className="mt-8 grid gap-0 min-[800px]:grid-cols-2 min-[800px]:gap-x-14">
          {facts.map((fact) => (
            <div key={fact.term} className="border-t border-border py-5">
              <dt className="mb-1 font-display text-xl font-bold text-text">
                {fact.term}
              </dt>
              <dd className="m-0 max-w-[60ch] text-muted-text">{fact.detail}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-7 flex flex-wrap gap-3">
          <Link
            href="/consultation"
            className="inline-flex min-h-12 items-center justify-center rounded-full border-[1.5px] border-primary bg-primary px-6 text-base font-semibold text-on-primary transition-colors hover:border-primary-hover hover:bg-primary-hover"
          >
            Saya mengerti, lanjutkan
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-12 items-center justify-center rounded-full border-[1.5px] border-primary bg-transparent px-6 text-base font-semibold text-primary transition-colors hover:bg-surface"
          >
            Kembali
          </Link>
        </div>
      </div>
    </section>
  );
}
