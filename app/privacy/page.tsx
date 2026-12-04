import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div className="flex flex-1 justify-center bg-background px-4 py-10">
      <main id="main-content" className="w-full max-w-2xl">
        <p className="text-sm font-medium text-primary">Temara</p>
        <h1 className="mt-1 text-3xl font-semibold text-text">
          Privasi &amp; Keselamatan
        </h1>
        <p className="mt-2 text-sm text-muted-text">
          Penjelasan ini tampil sebelum percakapan AI dimulai.
        </p>

        <div className="mt-6 space-y-4">
          <section className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-text">
              Data yang diproses
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-text">
              <li>
                Isi pesan yang kamu kirim selama sesi, untuk menghasilkan respons
                saat itu juga.
              </li>
              <li>
                Pesan diteruskan ke penyedia AI hanya dari server. Kunci API
                tidak pernah dikirim ke browser.
              </li>
              <li>
                Penyimpanan sementara memakai cookie HttpOnly; token sesi tidak
                dapat dibaca oleh JavaScript di halaman.
              </li>
            </ul>
          </section>

          <section className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-text">Retensi sesi</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-text">
              <li>Batas tidak aktif: 30 menit, diperpanjang hanya oleh aktivitas valid.</li>
              <li>Batas absolut: 2 jam sejak sesi dibuat, tidak dapat diperpanjang.</li>
              <li>Setelah batas tercapai, konteks sesi dihapus otomatis.</li>
              <li>Tidak ada riwayat percakapan permanen di database.</li>
            </ul>
          </section>

          <section className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-text">
              Yang perlu dihindari
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-text">
              <li>
                Jangan memasukkan identitas pribadi seperti nama lengkap, alamat,
                nomor telepon, atau nomor identitas.
              </li>
              <li>
                Jangan mengandalkan AI sebagai diagnosis medis, resep, atau
                pengganti profesional.
              </li>
              <li>
                Jangan mengirimkan data sensitif ke analytics atau log; platform
                ini tidak mencatat isi percakapan.
              </li>
            </ul>
          </section>

          <section className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-text">Hak kamu</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-text">
              <li>Bebas memakai layanan tanpa akun atau pembayaran.</li>
              <li>
                Dapat menyalin atau mengunduh Action Plan sebelum sesi berakhir.
              </li>
              <li>Dapat mengakhiri sesi kapan saja untuk menghapus konteks.</li>
              <li>
                Tetap dapat membaca materi edukasi walaupun layanan AI sedang
                tidak tersedia.
              </li>
            </ul>
          </section>

          <section className="rounded-xl border border-warning/40 bg-warning/5 p-6">
            <h2 className="text-lg font-semibold text-warning">
              Batasan penting
            </h2>
            <p className="mt-2 text-sm text-text">
              Temara bukan layanan darurat. AI tidak dapat memantau kondisimu,
              menghubungi layanan darurat, atau menjamin kerahasiaan di luar
              kebijakan penyedia AI. Jika kamu berada dalam bahaya langsung,
              hubungi layanan darurat setempat atau orang yang kamu percaya.
            </p>
          </section>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/consultation"
            className="flex-1 rounded-lg bg-primary px-5 py-3 text-center font-medium text-white hover:bg-primary-hover btn-focus"
          >
            Saya mengerti, mulai konsultasi
          </Link>
          <Link
            href="/"
            className="flex-1 rounded-lg border border-border px-5 py-3 text-center text-text hover:bg-accent-soft btn-focus"
          >
            Kembali ke beranda
          </Link>
        </div>
      </main>
    </div>
  );
}
