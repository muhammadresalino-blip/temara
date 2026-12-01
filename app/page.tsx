import Link from "next/link";

export default function HomePage() {
  return (
    <div className="flex flex-1 justify-center bg-background px-4 py-12">
      <main id="main-content" className="w-full max-w-2xl">
        <p className="text-sm font-medium text-primary">Temara</p>
        <h1 className="mt-2 text-4xl font-semibold leading-tight text-text">
          Kamu bisa mulai dengan bercerita.
        </h1>
        <p className="mt-4 max-w-xl leading-7 text-muted-text">
          Ruang anonim dan gratis untuk edukasi kesehatan mental serta dukungan
          awal dengan AI. Tanpa akun, tanpa pembayaran, tanpa riwayat permanen.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/consultation"
            className="flex-1 rounded-lg bg-primary px-5 py-3 text-center font-medium text-white hover:bg-primary-hover"
          >
            Awal konsultasi
          </Link>
          <Link
            href="/education"
            className="flex-1 rounded-lg border border-border bg-surface px-5 py-3 text-center text-text hover:bg-accent-soft"
          >
            Baca edukasi
          </Link>
        </div>

        <section className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-surface p-5">
            <h2 className="font-semibold text-primary">Anonim</h2>
            <p className="mt-1 text-sm text-muted-text">
              Tidak perlu nama, email, atau akun.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-5">
            <h2 className="font-semibold text-primary">Sementara</h2>
            <p className="mt-1 text-sm text-muted-text">
              Sesi berakhir setelah 30 menit tidak aktif atau 2 jam.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-5">
            <h2 className="font-semibold text-primary">Bukan diagnosis</h2>
            <p className="mt-1 text-sm text-muted-text">
              Dukungan awal, bukan pengganti profesional.
            </p>
          </div>
        </section>

        <p className="mt-8 text-xs text-muted-text">
          Dengan memulai konsultasi, kamu akan melihat penjelasan privasi lebih
          dulu. AI tidak memantau kondisimu dan tidak dapat menghubungi layanan
          darurat. Jika kamu dalam bahaya langsung, hubungi 119 atau orang yang
          kamu percaya.
        </p>

        <p className="mt-3 text-xs text-muted-text">
          <Link href="/privacy" className="font-medium text-primary underline">
            Privasi &amp; Keselamatan
          </Link>
        </p>
      </main>
    </div>
  );
}
