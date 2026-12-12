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
          Ringkasan cara Temara memproses data, baik untuk konsultasi maupun
          eksperimen AI lokal.
        </p>

        <div className="mt-6 space-y-4">
          <section className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-text">
              Ringkasan singkat
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-text">
              <li>
                Konsultasi memakai pendamping berbasis aturan di server Temara.
                Dalam konfigurasi default tidak ada API key dan tidak ada
                penyedia AI eksternal.
              </li>
              <li>
                AI lokal di{" "}
                <Link href="/labs" className="font-medium text-primary underline">
                  Lab AI lokal
                </Link>{" "}
                sepenuhnya opsional dan berjalan di perangkatmu. Teks percakapan
                tidak dikirim untuk inferensi.
              </li>
              <li>
                Tidak ada analytics, tidak ada riwayat chat permanen, dan tidak
                ada penjualan data.
              </li>
            </ul>
          </section>

          <section className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-text">
              Konsultasi di server
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-text">
              <li>
                Isi pesan diproses di server Temara hanya untuk menyusun balasan
                pada sesi itu.
              </li>
              <li>
                Konfigurasi default memakai pendamping berbasis aturan
                (<code className="rounded bg-accent-soft px-1">saya-sendiri</code>
                ): balasan disusun dari aturan tetap, bukan model AI generatif.
                Server tidak menghubungi penyedia AI eksternal dan tidak memakai
                API key.
              </li>
              <li>
                Jika operator kelak mengaktifkan penyedia AI eksternal, pesan akan
                diteruskan dari server ke penyedia tersebut. Halaman ini akan
                diperbarui sebelum itu diaktifkan.
              </li>
              <li>
                Cookie sesi memakai HttpOnly; token tidak dapat dibaca oleh
                JavaScript di halaman.
              </li>
              <li>
                Sesi disimpan sementara (memori server atau Redis) dan dihapus
                otomatis sesuai batas retensi di bawah.
              </li>
            </ul>
          </section>

          <section className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-text">
              AI lokal di browser (opsional)
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-text">
              <li>
                Hanya berjalan di{" "}
                <Link href="/labs" className="font-medium text-primary underline">
                  /labs
                </Link>{" "}
                setelah kamu menyetujui unduhan. Library Transformers.js diunduh
                dari jsDelivr dan model Qwen2.5-0.5B-Instruct (±750 MB) dari
                Hugging Face.
              </li>
              <li>
                Yang diunduh hanya kode library dan bobot model. Tidak ada teks
                percakapan yang dikirim ke jsDelivr, Hugging Face, atau server
                Temara.
              </li>
              <li>
                Inferensi berjalan di Web Worker pada perangkatmu. Tombol “Hapus
                sesi AI lokal” menghentikan worker dan melepas model dari memori.
              </li>
              <li>
                Browser dapat menyimpan file model di cache. Tombol “Hapus cache
                model” di{" "}
                <Link href="/labs" className="font-medium text-primary underline">
                  /labs
                </Link>{" "}
                menghapus cache model yang dikelola aplikasi; cache HTTP untuk
                library tetap dikelola browser.
              </li>
              <li>
                Panel lokal tidak melewati pipeline keselamatan server. Karena
                itu pesan berisiko diblokir di klien dan tidak diserahkan ke
                model.
              </li>
            </ul>
          </section>

          <section className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-text">Retensi sesi</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-text">
              <li>
                Batas tidak aktif: 30 menit, diperpanjang hanya oleh aktivitas
                valid.
              </li>
              <li>
                Batas absolut: 2 jam sejak sesi dibuat, tidak dapat diperpanjang.
              </li>
              <li>Setelah batas tercapai, konteks sesi dihapus otomatis.</li>
              <li>Tidak ada riwayat percakapan permanen di database.</li>
            </ul>
          </section>

          <section className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-text">
              Yang tidak kami lakukan
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-text">
              <li>Tidak memakai analytics atau pelacakan iklan.</li>
              <li>Tidak menyimpan riwayat percakapan permanen di database.</li>
              <li>Tidak menjual atau membagikan data ke pihak ketiga.</li>
              <li>
                Tidak mengirim isi pesan ke layanan AI eksternal dalam konfigurasi
                default.
              </li>
              <li>
                Tidak menampilkan nomor bantuan yang belum diverifikasi oleh
                operator.
              </li>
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
                Jangan mengandalkan Temara sebagai diagnosis medis, resep, atau
                pengganti profesional.
              </li>
              <li>
                Untuk AI lokal, hindari memakainya di perangkat bersama jika kamu
                tidak ingin orang lain melihat isi layar.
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
                Dapat menghapus sesi AI lokal kapan saja dari panel di{" "}
                <Link href="/labs" className="font-medium text-primary underline">
                  /labs
                </Link>
                .
              </li>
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
              kendali perangkat dan penyedia infrastruktur yang dipakai. Dalam
              konfigurasi default, tidak ada penyedia AI eksternal yang menerima
              pesanmu. Jika kamu berada dalam bahaya langsung, hubungi layanan
              darurat setempat atau orang yang kamu percaya.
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
