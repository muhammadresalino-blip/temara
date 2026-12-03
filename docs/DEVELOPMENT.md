# Temara — Panduan Engineering

> Dokumen operasional untuk menjalankan dan merawat aplikasi. Spesifikasi produk
> ada di `README.md`, `PRD.md`, `Security.md`, `Architecture.md`, `API.md`,
> `Business_Flow.md`, `Design.md`, `OpenCode.md`, dan `Agend.md` di root repo.

Ruang anonim dan gratis untuk edukasi kesehatan mental serta dukungan awal
dengan AI. Tanpa akun, tanpa pembayaran, tanpa riwayat percakapan yang disimpan.

> **Bukan diagnosis, bukan terapi, dan bukan layanan darurat.** AI tidak dapat
> memantau kondisi pengguna atau menghubungi bantuan. Jika ada risiko langsung,
> hubungi layanan darurat setempat atau orang yang dipercaya. Temara tidak
> menampilkan nomor yang belum diverifikasi.

## Cara kerja privasi

| Aspek | Perilaku |
| --- | --- |
| Identitas | Tidak ada login, nama, atau email. Sesi diwakili token acak. |
| Penyimpanan | Konteks percakapan hanya di memori server, tidak di database. |
| Kedaluwarsa | Idle 30 menit, absolut 2 jam. |
| Cookie | `temara_session`, `HttpOnly`, `SameSite=Strict`, `Secure` di produksi. `maxAge` memakai absolute TTL; idle TTL tetap ditegakkan server. |
| Action Plan | Dihitung dari konteks sementara, tidak disimpan di server; pengguna dapat menyalin/mengunduh dari browser. |
| Log | Tidak ada isi pesan, prompt, atau kunci API yang dicatat. |

Menutup sesi (`DELETE /api/v1/sessions/current`, alias `DELETE /api/sessions`)
langsung menghapus konteks dan cookie. Credential hanya dibaca dari cookie;
query `?id=` dan `sessionId` di body tidak diterima.

## Tumpukan teknologi

- Next.js 16 (App Router, Turbopack) + React 19 + TypeScript
- Tailwind CSS 4 (design token di `app/globals.css`)
- Zod untuk validasi input dan skema Action Plan
- Vitest untuk unit + integration test

## Menjalankan secara lokal

```bash
npm install
cp .env.example .env.local   # Windows: copy .env.example .env.local
npm run dev
```

Buka <http://localhost:3000>. Provider default adalah `mock`, sehingga tidak
diperlukan kunci API untuk mencoba alur lengkap.

### Variabel lingkungan

| Nama | Wajib | Keterangan |
| --- | --- | --- |
| `AI_PROVIDER` | tidak | `mock` (default), `openai`, `anthropic`, atau `9router`. |
| `AI_MODEL` | tidak | Override model; kosong berarti default provider. |
| `AI_PROVIDER_KEY` | untuk provider nyata | **Hanya server.** Jangan pernah memakai `NEXT_PUBLIC_`. |
| `NINE_ROUTER_ENDPOINT` | untuk `9router` | Endpoint router internal. |
| `MAX_MESSAGE_CHARS` | tidak | Batas panjang pesan, default `4000`. |

Salinan `.env.example` boleh di-commit; `.env.local` dan `.env*` lain
di-ignore oleh git.

## Skrip

```bash
npm run dev        # server pengembangan
npm run build      # build produksi
npm start          # jalankan hasil build
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit
npm test           # Vitest sekali jalan
npm run test:watch # Vitest mode watch
```

## Rute

| Rute | Tipe | Fungsi |
| --- | --- | --- |
| `/` | static | Beranda dan penjelasan singkat. |
| `/consultation` | client | Persetujuan privasi → chat → Action Plan → akhiri sesi. |
| `/action-plan` | client | Menampilkan, menyalin, dan mengunduh rencana dari `sessionStorage`. |
| `/education` | static | Katalog materi edukasi. |
| `/education/[category]` | static | Artikel Markdown; slug divalidasi di `proxy.ts`. |
| `/privacy` | static | Pemberitahuan privasi dan keselamatan. |
| `POST /api/v1/sessions` | API | Membuat sesi (wajib `privacyNoticeAccepted: true`); credential hanya di cookie. Alias lama: `POST /api/sessions`. |
| `GET /api/v1/sessions/current` | API | Status sesi dan tahap konsultasi dari cookie. Alias lama: `GET /api/sessions`. |
| `DELETE /api/v1/sessions/current` | API | Mengakhiri sesi dan menghapus cookie. Alias lama: `DELETE /api/sessions`. |
| `POST /api/v1/consultations/messages` | API | Pesan → krisis → tahap adaptif → provider → filter output; satu pertanyaan utama. |
| `POST /api/v1/consultations/continue` | API | Maju satu tahap bila konteks mencukupi; tidak memaksa lompat tahap. |
| `POST /api/chat` | API | Alias lama untuk `/api/v1/consultations/messages` (bentuk respons lama). |
| `POST /api/v1/action-plans` | API | Action Plan sesuai `API.md` §7: maksimal 3 langkah, ditekan saat krisis, tidak dipersistensi. Alias lama: `POST /api/action-plan`. |
| `GET /api/health` | API | Liveness probe tanpa detail konfigurasi. Alias: `GET /api/v1/health`. |

## Arsitektur keamanan

1. **Deteksi krisis deterministik** (`modules/safety/`, re-export di
   `lib/safety.ts`) berjalan sebelum provider
   dipanggil. Mencakup bahasa Indonesia formal, slang, typo, dan frasa ambigu.
   Status krisis bersifat *sticky* untuk sisa sesi.
2. **Prompt injection** ditolak sebelum provider dan tidak masuk ke konteks
   sesi.
3. **Output filtering** berlaku untuk semua provider: klaim diagnosis, resep,
   instruksi menyakiti diri, dan klaim kepastian diganti dengan pesan aman.
4. **Validasi input** dengan Zod, batas panjang pesan, dan rate limit
   (60 detik / 20 permintaan per IP+sesi).
5. **Provider terisolasi di server** (`ai/contracts.ts`, `ai/providers/`,
   `ai/registry.ts`, `ai/orchestrator.ts`), dengan timeout, retry terbatas,
   circuit breaker, dan health check tanpa panggilan vendor.
6. **Alur konsultasi terpandu** (`modules/consultation/`) bersifat adaptif:
   pengguna boleh minta saran langsung, mengoreksi ringkasan, atau berhenti.
   Satu pertanyaan utama per respons dan pertanyaan yang sama tidak diulang.
7. **Header keamanan** di `next.config.ts`: CSP, HSTS (produksi),
   `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`,
   `Permissions-Policy`.

### Nomor bantuan krisis

`content/crisis-resources.json` sengaja **kosong**. Hanya entri dengan
`status: "VERIFIED"` yang dimuat, dan nomor placeholder (misalnya
`0812-3456-7890`) otomatis ditolak. Tambahkan nomor hanya setelah verifikasi
tertulis dengan penyedia layanan; lihat protokol di dalam file tersebut.
Selama daftar kosong, UI menampilkan arahan untuk menghubungi layanan darurat
setempat atau orang yang dipercaya. Jangan menambahkan nomor ke UI, README,
atau artikel sebelum lolos verifikasi.

## Konten edukasi

Artikel berada di `content/education/*.md` dengan frontmatter sederhana
(`title`, `summary`, `lastReviewed`). `components/Markdown.tsx` hanya
merender subset Markdown yang dipakai (heading, paragraf, list, blockquote,
bold, link) sehingga HTML mentah tidak pernah dieksekusi.

## Pengujian

```bash
npm test
```

Cakupan saat ini:

- `tests/unit/session.test.ts` — TTL, refresh, batas absolut, hapus sesi,
  status krisis sticky, batas konteks.
- `tests/safety/crisis.test.ts` — deteksi krisis, prompt injection, filter
  output, ledger resource krisis.
- `tests/api/routes.test.ts` — kontrak API: sesi, cookie, krisis, action plan,
  rate limit, penghapusan sesi.
- `tests/action-plan.test.ts` — skema dan pembentukan Action Plan.

## Kesiapan produksi

Sebelum deploy publik:

- [ ] Tinjau DPA provider (retensi, pelatihan model, lokasi pemrosesan) lalu
      set `AI_PROVIDER` dan `AI_PROVIDER_KEY` di secret manager.
- [ ] Ganti penyimpanan sesi dan rate limit in-memory dengan Redis agar
      konsisten di banyak instance.
- [ ] Verifikasi nomor bantuan krisis dan isi ledger.
- [ ] Aktifkan HTTPS dan pastikan `Strict-Transport-Security` terkirim.
- [ ] Siapkan monitoring error tanpa mencatat isi percakapan.
- [ ] Tinjau ulang CSP bersama tim keamanan sebelum rilis.

## Batasan yang diketahui

- Sesi dan rate limit disimpan di memori proses; restart atau multiple
  instance akan mengosongkannya.
- Action Plan dibentuk secara deterministik dari topik percakapan, belum
  memanggil provider untuk output terstruktur.
- Daftar resource krisis kosong sampai verifikasi selesai.
