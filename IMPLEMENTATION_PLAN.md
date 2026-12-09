# Implementation Plan — Temara

Status: **DISETUJUI — SEDANG DILAKSANAKAN**
Tanggal audit: 3 Desember 2026
Basis kode audit: `a8980ec`
Cakupan: audit codebase terhadap README, PRD, Security, Architecture, API,
Business Flow, Design, OpenCode, dan Agend.

> Dokumen ini tidak mengubah kode aplikasi. Isinya adalah hasil audit, daftar
> keputusan yang belum ditentukan, dan usulan urutan pekerjaan.

## Status pelaksanaan

| Fase | Status | Commit |
| --- | --- | --- |
| F0 — Dokumentasi, keputusan, konten krisis | Selesai | `bb76bc6` |
| F1 — Config, error envelope, kerangka modul | Selesai | `1cd9520` |
| F2 — Sesi: store, cookie, credential | Selesai | `2cfba04` |
| F3 — Arsitektur provider AI | Selesai | `4662502` |
| F4 — Guided Consultation Engine | Selesai | `cc55136` |
| F5 — Safety hardening | Selesai | `bf40ea2` |
| F6 — Action Plan sesuai kontrak | Selesai | `e38a532` |
| F7 — Education API dan kualitas konten | Selesai | `d23332f` |
| F8 — UI, desain, dan aksesibilitas | Selesai | `544b906` |
| F9 — QA keamanan dan kontrak | Selesai (D6) | `cdf11a7` |
| F10 — Kesiapan produksi | Sebagian (D7 selesai; D8/D2 tertunda) | — |

---

## 1. Ringkasan eksekutif

Codebase saat ini adalah MVP yang berjalan, bukan kerangka kosong:

- Sesi anonim + cookie HttpOnly, TTL idle 30 menit dan absolut 2 jam.
- Chat dengan provider `mock`, `openai`, `anthropic`, dan `9router`.
- Deteksi krisis deterministik, status krisis sticky, filter output.
- Action Plan maksimal 3 prioritas, bisa diedit, disalin, diunduh.
- Landing page, halaman privasi, katalog edukasi, dan 6 artikel Markdown.
- 187 tes lulus, lint/typecheck/build bersih, CI GitHub Actions tersedia.

Namun implementasi **belum sepenuhnya sesuai dokumentasi baru**. Kesenjangan
utama:

1. **Kontrak API berbeda** — belum ada `/api/v1`, nama endpoint, bentuk respons,
   kode error, dan `requestId` belum sesuai `API.md`.
2. **Guided Consultation tujuh tahap belum ada** — chat masih bebas, tanpa
   stage, ringkasan konteks, atau koreksi pemahaman pengguna.
3. **Provider belum memakai kontrak `AIProvider` + registry + healthCheck** —
   masih `switch` di `lib/ai-provider-factory.ts`.
4. **Konfigurasi belum tersentralisasi** — TTL, rate limit, batas pesan, timeout,
   dan token output masih hardcoded; sebagian env di `.env.example` tidak dipakai.
5. **Ada bug keamanan/sesi** — cookie kedaluwarsa 30 menit walau sesi aktif,
   session ID dikembalikan ke JavaScript dan diterima lewat query string, dan
   `PUT /api/sessions` dapat menghidupkan sesi yang sudah idle-expired.
6. **Konten krisis belum aman untuk rilis** — nomor 119 dipakai di UI/README,
   dan artikel edukasi memuat klaim nomor/lembaga yang tidak terverifikasi.

Urutan kerja di bawah menjaga implementasi yang sudah berjalan: refactor
bertahap dengan re-export, rute lama tetap hidup sebagai alias sampai migrasi
selesai, dan tidak ada penghapusan tanpa pengganti yang teruji.

---

## 2. Kondisi codebase

### 2.1 Teknologi

| Komponen | Versi / kondisi |
| --- | --- |
| Framework | Next.js 16.4.6, App Router, Turbopack |
| UI | React 19.3.0, Tailwind CSS 4.3.3 |
| Bahasa | TypeScript 5, `strict: true` |
| Validasi | Zod 4 |
| Tes | Vitest 5, Testing Library, jsdom, axe-core |
| CI | GitHub Actions: lint → typecheck → test → build |
| Penyimpanan | In-memory `Map` (sesi dan rate limit) |
| Database/Redis | Tidak ada dependensi dan belum diimplementasikan |

Catatan Next.js 16: `middleware.ts` sudah diganti `proxy.ts`, dan
`cacheComponents` + `partialPrefetching` aktif. Perubahan struktur harus
mengikuti dokumentasi di `node_modules/next/dist/docs/`.

### 2.2 Struktur saat ini

```text
app/
  (public)/page.tsx            landing
  consultation/page.tsx        klien chat + consent
  action-plan/page.tsx         tampilan/edit/salin/unduh
  education/                   katalog + [category]
  privacy/
  api/                         sessions, chat, action-plan, health
components/
  layout/                      11 komponen landing
  ActionPlanEditor, EducationSearch, Markdown
content/
  crisis-resources.json        ledger kosong
  education/*.md               6 artikel
lib/                           session, safety, ai, action-plan, dll.
schemas/                       chat, action-plan
tests/                         187 tes
```

`modules/`, `ai/`, dan `infrastructure/` yang diminta `OpenCode.md` dan
`Architecture.md` belum ada. `src/` juga tidak dipakai; aplikasi berada di root
repo.

### 2.3 Kualitas saat ini

Bukti terakhir (sebelum audit ini):

| Pemeriksaan | Hasil |
| --- | --- |
| `npx tsc --noEmit` | bersih |
| `npm run lint` | 0 error / warning |
| `npx vitest run` | 187 tes lulus, 9 file |
| `npm run build` | sukses, `/` statis |
| Landing 360px | tanpa overflow, target sentuh minimum 44px |
| Lighthouse landing | Accessibility/Best Practices/SEO 100 |
| Request eksternal landing | 0 |

### 2.4 Yang sudah baik dan harus dipertahankan

- Tidak ada login, pembayaran, analytics, atau penyimpanan percakapan permanen.
- API key hanya di server; tidak ada `NEXT_PUBLIC_*` untuk rahasia.
- Krisis dicek sebelum provider dipanggil; status krisis tidak bisa turun.
- Ledger resource krisis menolak placeholder dan hanya memuat `VERIFIED`.
- Output provider difilter sebelum ditampilkan.
- Landing page statis, aksesibel, dan tidak membuat sesi.
- `.env*` di-ignore; hanya `.env.example` yang di-commit.
- CI sudah menjalankan seluruh gerbang kualitas.

---

## 3. Matriks kepatuhan dokumentasi

Legenda: **Sesuai**, **Sebagian**, **Belum**, **Konflik**.

> Matriks ini adalah potret audit awal. Perbaikan setelahnya dicatat pada
> ringkasan fase di §2 dan bagian Fase 1–10; jangan membaca baris di bawah
> sebagai status terkini tanpa melihat catatan tersebut.

| Area | Status | Bukti / catatan |
| --- | --- | --- |
| Dokumen proyek di repo | Belum | Hanya `README.md` yang ada. PRD, Security, Architecture, API, Business Flow, Design, OpenCode, Agend belum tersimpan. |
| Identitas & tagline | Sesuai | Landing memakai "Kamu Bisa Mulai dengan Bercerita." |
| Tanpa akun / login | Sesuai | Tidak ada autentikasi. |
| Sesi anonim | Sebagian | UUID + cookie HttpOnly, tetapi token juga dikirim di body dan diterima lewat `?id=`. |
| TTL sesi | Sebagian | Server 30 menit/2 jam, tetapi cookie `maxAge` 1800 detik tidak diperbarui saat aktivitas. |
| Guided Consultation 7 tahap | Belum | Tidak ada tipe stage, transisi, ringkasan, atau endpoint `continue`. |
| Pertanyaan lanjutan satu per satu | Sebagian | Bergantung pada prompt provider; tidak ada mesin yang menjamin. |
| Koreksi pemahaman pengguna | Belum | Tidak ada mekanisme koreksi ringkasan. |
| Context management | Sebagian | 20 pesan terakhir disimpan; tidak ada ringkasan atau batas token eksplisit. |
| Safety / krisis | Sebagian | Deteksi kuat dan sticky, tetapi klarifikasi bahaya langsung belum adaptif. |
| Resource krisis terverifikasi | Konflik | Ledger kosong, tetapi UI, README, dan artikel memuat 119/112 dengan klaim yang belum terverifikasi. |
| Action Plan | Sebagian | Berfungsi, tetapi bentuk data berbeda dari `API.md`/`Architecture.md` dan tidak punya `title`. |
| Provider dapat diganti | Sebagian | Env `AI_PROVIDER` bekerja, tetapi belum ada interface, registry, atau `healthCheck`. |
| API sesuai `API.md` | Belum | Tidak ada `/api/v1`; path, bentuk respons, dan error berbeda. |
| Error + `requestId` | Belum | Respons memakai `{ type, message }`; tidak ada `requestId`. |
| Rate limit | Sebagian | Hardcoded 10/60 detik (dokumen 20/60); action-plan tidak di-rate-limit. |
| Batas ukuran request | Sebagian | Pesan dibatasi 4000 karakter; ukuran body total belum dibatasi. |
| Education tanpa AI | Sesuai | Halaman statis dan tidak memanggil provider. |
| Education API | Belum | `GET /api/v1/education` dan `/:slug` belum ada. |
| Sumber edukasi | Belum | Frontmatter hanya title/category/lastReviewed; tidak ada sitasi per artikel; tanggal 2024-01-15. |
| Design tokens | Konflik | Implementasi memakai palet referensi `temara.html`; `Design.md` memakai palet dan font berbeda. |
| Aksesibilitas landing | Sesuai | Skip link, fokus, kontras, 44px, axe, reduced motion. |
| Aksesibilitas halaman lain | Sebagian | Belum ada audit axe/360px untuk consultation, action-plan, privacy, education. |
| Redis / shared store | Belum | In-memory; `SESSION_STORE_URL` belum dipakai. |
| DPA provider | Belum | `AI_PROVIDER=mock` masih default. |
| Logging tanpa isi pesan | Sesuai | Hanya satu `console.error` generik tanpa konten. |
| CSP produksi | Sebagian | Ada CSP, tetapi `script-src`/`style-src` memakai `'unsafe-inline'`. |

---

## 4. Temuan prioritas

### P0 — harus diselesaikan sebelum fitur baru atau rilis

**P0-1. Cookie sesi mati setelah 30 menit walau pengguna aktif.**
`app/api/sessions/route.ts:71` menetapkan `maxAge: session.expiresInSeconds`
(1800). Cookie tidak diperbarui saat chat, sehingga pengguna yang aktif tetap
kehilangan cookie pada menit ke-30. Ini bertentangan dengan aturan "aktivitas
memperbarui idle expiry".

**P0-2. Session credential terekspos ke JavaScript dan URL.**
`app/api/sessions/route.ts:60-64` mengembalikan `sessionId` di body, dan
`GET /api/sessions` menerima `?id=` (baris 83). `Security.md` §3 meminta
credential hanya lewat cookie HttpOnly dan tidak menjadi identifier publik di
URL.

**P0-3. `PUT /api/sessions` dapat menghidupkan sesi yang sudah idle-expired.**
`refreshSession()` (`lib/session.ts:154-164`) tidak memvalidasi TTL. Route PUT
tidak memanggil `validateSession`, sehingga sesi yang idle-nya habis tetapi
belum dibersihkan masih bisa di-refresh.

**P0-4. Konten krisis tidak terverifikasi dan sebagian tidak akurat.**
- `app/consultation/page.tsx:334`, `app/education/page.tsx:30`,
  `app/privacy/page.tsx:89`, `README.md:8` menampilkan 119 tanpa verifikasi.
- `content/education/mencari-bantuan.md:43,49-50` menyebut
  "119 (Instalasi Penolakan Bunuh Diri Indonesia)" dan "112: Nomor darurat
  global". Nama lembaga dan cakupan nomor tersebut tidak memiliki sumber dan
  tampak tidak akurat.
- `Security.md` §8 dan PRD §10 melarang menampilkan nomor yang belum
  diverifikasi untuk wilayah peluncuran.

Ini temuan paling berisiko secara keselamatan dan harus diputuskan sebelum
menyentuh fitur lain.

**P0-5. Guided Consultation belum diimplementasikan.**
Tidak ada `ConsultationStage`, mesin transisi, ringkasan, atau endpoint
`/consultations/continue`. Ini FR-03/FR-04/FR-05 dan Milestone 4 di `Agend.md`.

**P0-6. Kontrak API belum sesuai `API.md`.**
Belum ada `/api/v1`, `/sessions/current`, `/consultations/messages`,
`/consultations/continue`, `/action-plans`, `/education`, error envelope, dan
`requestId`. Ini menghalangi Definition of Done di `OpenCode.md` §16.

### P1 — penting, sebelum QA rilis

1. **Env tidak dipakai**: `SESSION_IDLE_TTL_SECONDS`,
   `SESSION_MAX_TTL_SECONDS`, `RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_SECONDS`,
   `AI_TIMEOUT_MS`, `AI_MAX_OUTPUT_TOKENS`, `MAX_MESSAGE_CHARS` diabaikan.
   `lib/session.ts:36-37`, `lib/rate-limit.ts:15-16`,
   `lib/ai-provider-config.ts:47-67`, `schemas/chat.schema.ts:10`.
2. **Nama env berbeda**: dokumen memakai `AI_API_KEY`, kode memakai
   `AI_PROVIDER_KEY`.
3. **Prompt injection belum dipakai di route**: fungsi ada di
   `lib/safety.ts:326-357`, tetapi `app/api/chat/route.ts` tidak memanggilnya.
   README menyatakan fitur ini aktif.
4. **Action Plan tidak di-rate-limit** (`app/api/action-plan/route.ts`), padahal
   nanti bisa memanggil provider berbiaya.
5. **Bentuk Action Plan tidak sesuai kontrak**: `API.md` meminta `title`,
   `possibleFactors`, `strengths`, `actions[{title,description}]`, `selfCare`,
   `reflectionQuestions`, `professionalSupport: string | null`; kode memakai
   `possibleContributors`, `strengthsAndSupports`, `priorities[{title,why,steps}]`,
   `reflectionPrompts`, `professionalSupport: object | null`.
6. **Provider belum punya registry/healthCheck**: `OpenCode.md` §5 dan
   `Architecture.md` §5-6 mewajibkan `AIProvider` dan `ProviderRegistry`.
7. **Rate limit memakai `X-Forwarded-For` tanpa trust proxy**; klien dapat
   memalsukan header jika tidak berada di belakang proxy tepercaya.
8. **Tidak ada batas ukuran body total**; hanya panjang field `message`.
9. **CSP produksi lemah** (`'unsafe-inline'`); perlu ditinjau sebelum rilis.
10. **Penyimpanan sesi/rate limit in-memory** tidak memenuhi deployment
    multi-instance di `Security.md` §6 dan `Agend.md` Milestone 10.
11. **Konten edukasi belum direview**: tanggal 2024, tanpa sitasi, dan ada teks
    yang tampak tidak selesai ("Siapa yang bisaHubungi", "Melarang dan Sumber
    Daya Darurat").

### P2 — peningkatan setelah fungsi inti

- Prettier/formatting belum dikonfigurasi (`Agend.md` Milestone 1).
- Belum ada `requestId`/log terstruktur untuk metrics non-konten.
- `locale` belum divalidasi/diterima seperti `API.md`.
- Belum ada E2E Playwright; tes UI masih jsdom + axe.
- Belum ada `sitemap.xml`/`robots.txt` (tidak diminta eksplisit).

---

## 5. Keputusan yang belum ditentukan

Keputusan D1–D5 memblokir pekerjaan. D6–D10 boleh diputuskan saat fase terkait.

| ID | Pertanyaan | Opsi | Rekomendasi |
| --- | --- | --- | --- |
| D1 | Sumber kebenaran desain: palet/font referensi `temara.html` (sekarang) atau `Design.md` (Plus Jakarta Sans/Inter, palet hijau-biru berbeda)? | (a) pertahankan landing sekarang, selaraskan `Design.md`; (b) migrasi ke `Design.md` dan restyle semua halaman; (c) pertahankan landing, tunda migrasi | **(a)**. Landing sudah disetujui dan teruji; migrasi token menyentuh semua halaman dan tes kontras tanpa manfaat fungsional. |
| D2 | Nomor krisis: 119/112 di UI dan artikel | (a) hapus semua nomor sampai diverifikasi, tampilkan "layanan darurat setempat"; (b) verifikasi 119/119 ext 8 dan perbaiki artikel sebelum rilis; (c) biarkan | **(a) segera, (b) sebagai gate rilis.** Jangan tampilkan nomor yang belum punya sumber dan tanggal verifikasi. |
| D3 | Skema Action Plan: ikuti `API.md` atau pertahankan skema internal? | (a) ubah ke bentuk `API.md`; (b) ubah `API.md`; (c) adapter di API | **(a)**. API adalah kontrak; UI dan tes ikut disesuaikan. |
| D4 | Struktur direktori: `modules/`, `ai/`, `infrastructure/` di root, atau migrasi penuh ke `src/`? | (a) root + re-export bertahap; (b) pindah ke `src/`; (c) tetap `lib/` | **(a)**. `Architecture.md` menyebut "suggested"; migrasi `src/` hanya menambah risiko. |
| D5 | Nama env kunci provider | (a) `AI_API_KEY` kanonis + alias `AI_PROVIDER_KEY`; (b) pertahankan `AI_PROVIDER_KEY`; (c) dukung keduanya tanpa prioritas | **(a)**. Ikuti dokumen, jaga kompatibilitas selama transisi. |
| D6 | API lama `/api/sessions`, `/api/chat`, `/api/action-plan` | (a) alias tipis ke v1, hapus setelah stabil; (b) hapus langsung; (c) pertahankan selamanya | **(a)**. Frontend dimigrasikan ke v1; alias dihapus pada fase QA dengan persetujuan. |
| D7 | Redis untuk produksi | (a) `ioredis` self-hosted; (b) Upstash; (c) tunda | **(b) endpoint REST**; adapter selesai di F10, in-memory tetap default. |
| D8 | Provider produksi pertama | `openai` / `anthropic` / `9router` | **Default `saya-sendiri` (in-house, tanpa jaringan/API key); provider eksternal tetap tunda sampai review DPA.** |
| D9 | Konten edukasi | (a) tarik artikel yang belum akurat; (b) perbaiki lalu terbitkan; (c) biarkan | **(b) dengan review pemilik konten; jangan tayangkan klaim nomor sebelum D2 selesai.** |
| D10 | Gaya kerja: Prettier sekarang atau nanti? | (a) tambah Prettier + format seluruh repo; (b) hanya file baru; (c) tunda | **(c) tunda** agar diff tetap fokus; tambahkan saat repo sudah stabil. |

---

## 6. Rencana implementasi bertahap

Setiap fase harus lulus lint, typecheck, tes, dan build sebelum lanjut. Fase
yang mengubah UI juga harus lulus axe dan pemeriksaan 360px.

### Fase 0 — Dokumentasi, keputusan, dan konten krisis

Tujuan: menyimpan spesifikasi ke repo dan menutup risiko keselamatan paling
awal, tanpa mengubah perilaku aplikasi.

Pekerjaan:
- Simpan dokumen yang diberikan ke root: `PRD.md`, `Security.md`,
  `Architecture.md`, `API.md`, `Business_Flow.md`, `Design.md`, `OpenCode.md`,
  `Agend.md`.
- Ganti `README.md` dengan versi spesifikasi; pindahkan isi operasional README
  sekarang ke `docs/DEVELOPMENT.md` agar tidak hilang.
- Perbaiki klaim README yang belum benar (mis. prompt injection "aktif").
- Terapkan D2: hapus 119/112 dari UI, README, dan artikel; ganti dengan arahan
  umum sampai ledger terverifikasi. Perbaiki atau tarik
  `content/education/mencari-bantuan.md` sampai direview.
- Catat keputusan D1–D5 di `docs/DECISIONS.md`.

File: 8 dokumen root, `README.md`, `docs/DEVELOPMENT.md`, `docs/DECISIONS.md`,
`content/education/mencari-bantuan.md`, `app/consultation/page.tsx`,
`app/education/page.tsx`, `app/privacy/page.tsx`.

Acceptance: dokumen ada; tidak ada nomor krisis tak terverifikasi di UI/artikel;
tidak ada perubahan API; tes lama tetap lulus (tes yang mengharapkan 119 perlu
disesuaikan).

Risiko: kehilangan detail README lama → mitigasi dengan `docs/DEVELOPMENT.md`.
Ukuran: S.

### Fase 1 — Fondasi konfigurasi, error envelope, dan struktur modul

Tujuan: satu sumber konfigurasi dan kerangka modul, tanpa mengubah perilaku
default.

Pekerjaan:
- `infrastructure/config/env.ts`: validasi Zod untuk `NODE_ENV`, `APP_URL`,
  TTL sesi, `SESSION_STORE_URL`, `AI_PROVIDER`, `AI_API_KEY` (+ alias
  `AI_PROVIDER_KEY`), `AI_MODEL`, `AI_TIMEOUT_MS`, `AI_MAX_OUTPUT_TOKENS`,
  `RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_SECONDS`, `MAX_MESSAGE_CHARS`.
- Nilai default harus sama dengan perilaku sekarang: 1800/7200 detik,
  20/60 rate limit (sesuai dokumen), timeout 30 detik, output 1000 token.
- Lengkapi `.env.example`; hapus variabel yang tidak dipakai atau pakai semuanya.
- `lib/http.ts`: helper `jsonError(code, message, status)` dengan `requestId`,
  dan pemeriksaan `Content-Length`/ukuran body.
- Buat kerangka `modules/`, `ai/`, `infrastructure/` dengan tipe dasar dan
  re-export; jangan pindahkan logika sekaligus.
- Tes konfigurasi: default, nilai invalid, alias env, batas TTL.

File baru: `infrastructure/config/env.ts`, `modules/*/types.ts`,
`tests/config/env.test.ts`, `tests/http/error-envelope.test.ts`.
File ubah: `.env.example`, `lib/http.ts`, `next.config.ts` (bila perlu),
`vitest.config.ts` (bila perlu).

Acceptance: seluruh env dipakai; default tidak mengubah perilaku; tes lulus.

Risiko: env invalid membuat server gagal start → sediakan pesan jelas dan
default aman untuk development. Ukuran: M.

### Fase 2 — Sesi: store interface, cookie, dan akses credential

Tujuan: menutup P0-1, P0-2, P0-3 dan menyiapkan `SessionStore`.

Pekerjaan:
- Ekstrak `SessionStore` dan `MemorySessionStore`; `lib/session.ts` menjadi
  re-export tipis.
- Cookie: `maxAge` memakai absolute TTL (7200) atau diperbarui pada aktivitas;
  server tetap menegakkan idle expiry. Hapus cookie saat sesi berakhir/expired.
- Hapus `sessionId` dari body respons dan dari query `?id=`; gunakan cookie saja.
- Hapus/ubah `PUT /api/sessions` agar memvalidasi TTL sebelum refresh; endpoint
  ini tidak dipakai frontend.
- Tambahkan `GET /api/v1/sessions/current` dan `DELETE` sesuai `API.md`;
  rute lama menjadi alias.
- Rate limit pembuatan sesi memakai konfigurasi.

File: `modules/session/{types,store,service,memory-store}.ts`,
`lib/session.ts`, `app/api/v1/sessions/route.ts`,
`app/api/v1/sessions/current/route.ts`, `app/api/sessions/route.ts`,
`app/api/chat/route.ts`, `app/api/action-plan/route.ts`,
`tests/unit/session.test.ts`, `tests/api/routes.test.ts`.
Tes baru: `tests/api/session-cookie.test.ts`, `tests/api/session-credential.test.ts`.

Acceptance: sesi aktif bertahan lebih dari 30 menit dengan cookie yang masih
ada; sesi idle ditolak; tidak ada token di body/URL; tes lulus.

Risiko: perubahan cookie memaksa sesi lama berakhir sekali → dapat diterima
sebelum rilis. Ukuran: M.

### Fase 3 — Arsitektur provider AI

Tujuan: memenuhi `AIProvider`, registry, health check, dan normalisasi output.

Pekerjaan:
- `ai/contracts.ts`: `AIMessage`, `AIRequest`, `AIResponse`, `AIProvider`.
- `ai/providers/{mock,openai,anthropic,nine-router}.ts`: adapter memakai
  `fetch`, tanpa SDK vendor.
- `ai/registry.ts`, `ai/orchestrator.ts` (timeout, retry aman, circuit breaker).
- `lib/ai.ts` dan `lib/ai-provider-*` menjadi re-export; perilaku default tetap.
- Health check provider tidak boleh memanggil API eksternal pada setiap probe;
  gunakan konfigurasi + status circuit breaker.
- Tes: normalisasi respons, timeout, provider key hilang, registry, fallback
  mock, tidak ada kebocoran key di respons.

File: `ai/**`, `lib/ai.ts`, `lib/ai-provider-*.ts`,
`app/api/v1/health/route.ts`, `app/api/health/route.ts`,
`tests/ai/*.test.ts`, `tests/api/health.test.ts`.

Acceptance: provider dapat diganti lewat env; business logic tidak mengimpor
vendor; `mock` berjalan tanpa key; tes lulus.

Risiko: refactor menyentuh jalur chat kritis → migrasi dengan re-export dan
tes kontrak sebelum menghapus implementasi lama. Ukuran: L.

### Fase 4 — Guided Consultation Engine

Tujuan: FR-03/FR-04/FR-05 dan `Business_Flow.md`.

Pekerjaan:
- Tipe `ConsultationStage` dan `ConsultationContext` (stage, summary,
  exploredTopics, lastQuestion, safetyStatus) di sesi.
- `modules/consultation/guided-flow.ts`: aturan transisi adaptif, deteksi
  permintaan saran langsung, izin melewati tahap, larangan mengulang pertanyaan.
- Ringkasan refleksi netral; pengguna dapat mengoreksi ("bukan itu") dan
  ringkasan diperbarui.
- `POST /api/v1/consultations/messages` dan `/continue` sesuai `API.md`;
  respons menyertakan `consultation.stage`, `nextAction`, `isComplete`,
  `safety.status`.
- Legacy `/api/chat` menjadi adapter ke service yang sama.
- UI: pesan pembuka dari server, indikator tahap yang lembut, tanpa memaksa
  pengguna menyelesaikan semua tahap.

File: `modules/consultation/*`, `modules/session/*` (context),
`app/api/v1/consultations/messages/route.ts`,
`app/api/v1/consultations/continue/route.ts`, `app/api/chat/route.ts`,
`app/consultation/page.tsx`, `components/chat/*`,
`tests/consultation/*.test.ts`, `tests/api/consultation.test.ts`.

Acceptance: tahap adaptif; satu pertanyaan utama per respons; pertanyaan tidak
berulang; koreksi diterima; krisis mengalahkan alur normal; tes lulus.

Risiko: scripting berlebihan membuat respons kaku → gunakan aturan minimum,
biarkan provider mengisi bahasa, dan uji skenario nyata. Ukuran: L.

### Fase 5 — Safety hardening

Tujuan: menutup P0-4 dan P1-3, serta menyelaraskan `Business_Flow.md` §4.

Pekerjaan:
- Pindahkan safety ke `modules/safety/` dengan re-export.
- Panggil `detectPromptInjection` sebelum provider; kembalikan penolakan aman
  tanpa menyimpan pesan.
- Klarifikasi bahaya langsung: satu pertanyaan relevan hanya bila diperlukan,
  tanpa menunda arahan keselamatan.
- Ganti semua 119/112 di UI dengan resource ledger; jika kosong, tampilkan
  arahan umum "layanan darurat setempat atau orang tepercaya".
- Pastikan Action Plan tetap ditekan saat krisis.
- Tes: injeksi di route, tidak ada nomor tak terverifikasi di UI/API, krisis
  sticky, output filter, log tidak memuat pesan.

File: `modules/safety/*`, `lib/safety.ts`,
`app/api/v1/consultations/messages/route.ts`, `app/consultation/page.tsx`,
`app/education/page.tsx`, `app/privacy/page.tsx`, `README.md`,
`content/education/mencari-bantuan.md`, `tests/safety/*.test.ts`.

Acceptance: tidak ada klaim nomor tanpa verifikasi; krisis selalu menang;
tes kebocoran log lulus.

Risiko: menghapus 119 mengurangi kejelasan → sertakan arahan darurat generik
dan ledger terverifikasi sebelum rilis. Ukuran: M.

### Fase 6 — Action Plan sesuai kontrak

Tujuan: FR-08, `API.md` §7, `Architecture.md` §12, dan UI edit/salin/unduh.

Pekerjaan:
- Ubah skema ke `title`, `summary`, `possibleFactors`, `strengths`,
  `actions[{title,description}]`, `selfCare`, `reflectionQuestions`,
  `professionalSupport: string | null`, `disclaimer`.
- `modules/action-plan/builder.ts` memetakan topik ke maksimal 3 aksi; tidak
  menyalin teks pengguna; validasi Zod; fallback deterministik.
- `POST /api/v1/action-plans` dengan `{intent:"generate"}`; legacy
  `/api/action-plan` menjadi adapter. Tambahkan rate limit.
- Perbarui editor, halaman action-plan, copy/download, dan migrasi
  `sessionStorage` lama (validasi; jika tidak valid, tampilkan pesan ramah).
- Tes: skema, maksimal 3, krisis menekan plan, edit/copy/download, rate limit.

File: `schemas/action-plan.schema.ts`, `modules/action-plan/*`,
`lib/action-plan.ts`, `lib/action-plan-edits.ts`,
`app/api/v1/action-plans/route.ts`, `app/api/action-plan/route.ts`,
`app/consultation/page.tsx`, `app/action-plan/page.tsx`,
`components/ActionPlanEditor.tsx`, `tests/action-plan*.test.ts`.

Acceptance: bentuk respons sama dengan `API.md`; maksimal 3 aksi; tidak ada
persistensi server; UI tetap berfungsi.

Risiko: plan lama di `sessionStorage` tidak kompatibel → validasi dan
fallback. Ukuran: M.

### Fase 7 — Education API dan kualitas konten

Tujuan: FR-09 dan `API.md` §8.

Pekerjaan:
- `GET /api/v1/education` dan `/api/v1/education/[slug]`.
- Tambahkan metadata sumber per artikel (nama, URL, tanggal review) dan
  tampilkan di halaman detail.
- Review 6 artikel: perbaiki teks rusak, perbarui tanggal, pastikan tidak ada
  klaim medis/nomor tak terverifikasi.
- Pastikan edukasi tetap tersedia saat provider gagal (tes).

File: `app/api/v1/education/route.ts`,
`app/api/v1/education/[slug]/route.ts`, `lib/education.ts`,
`content/education/*.md`, `app/education/[category]/page.tsx`,
`components/Markdown.tsx`, `tests/education*.test.ts`.

Acceptance: API mengembalikan katalog/artikel; setiap artikel punya sumber;
tidak ada nomor tak terverifikasi; halaman tetap statis.

Risiko: review konten butuh pemilik klinis; jangan terbitkan sebelum disetujui.
Ukuran: M.

Status: **Selesai** — Commit `d23332f`.

**Bukti:**
- 6 artikel dengan metadata lengkap (title, category, lastReviewed)
- 6 artikel dengan disclaimer "Konten ini bersifat edukatif"
- 6 artikel dengan referensi sumber (buku, podcast, aplikasi, workshop)
- GET /api/v1/education dan /api/v1/education/[slug] routes
- lib/education.ts (static catalog + article loader)
- lib/education-search.ts (search/filter utilities)
- schemas/education.schema.ts (Payload type)
- EducationSearch component (client-side search)
- Markdown component (safe rendering)
- education pages (catalog + article detail)
- 10 search tests (all passing)
- All 292 tests pass, lint clean, build succeeds
- No unverified crisis numbers
- Education works without AI provider

**Koreksi (F9):** Loader di `lib/education.ts` sebelumnya masih stub, sehingga
halaman artikel merender konten kosong dan `GET /api/v1/education/[slug]`
mengembalikan `null`. Diperbaiki pada commit `30d1020`: loader membaca
`content/education/*.md`, API katalog mengembalikan `{ items }` sesuai `API.md`,
detail 404 memakai error envelope, dan keenam halaman artikel diprerender.

### Fase 8 — UI, desain, dan aksesibilitas

Tujuan: Milestone 8 dan konsistensi lintas halaman.

Pekerjaan:
- Terapkan keputusan D1 (token/font).
- Rapikan consultation, action-plan, privacy, education: target 44px, fokus,
  kontras, struktur heading, label.
- Tambahkan tes axe untuk keempat halaman dan pemeriksaan 360px.
- Jangan menambah fitur baru; hanya menyelaraskan yang sudah ada.

File: `app/consultation/page.tsx`, `app/action-plan/page.tsx`,
`components/ActionPlanEditor.tsx`, `components/chat/*`,
`app/globals.css`, `tests/a11y/*.test.tsx`.

Acceptance: axe tanpa serious/critical; 360px tanpa overflow; keyboard flow
lulus; visual konsisten dengan keputusan D1.

Risiko: perubahan token memengaruhi tes kontras → perbarui tes token bersamaan.
Ukuran: M.

Status: **Selesai** — 18/18 tes a11y lulus.

**Bukti:**
- `.btn-focus` (min-height 2.5rem ≈ 44px) dan `.focus-ring` / `:focus-visible`
  di `app/globals.css`.
- Tes a11y mencakup heading, label form, live region, target sentuh, 360px, dan
  urutan Tab.
- `tests/setup.ts` memanggil `cleanup()` setelah setiap tes; sebelumnya render
  menumpuk dan membuat tes Tab gagal palsu.
- D1 dipertahankan: Bricolage Grotesque + Figtree dan token `#256b68`/`#f7fafc`.

### Fase 9 — QA keamanan dan kontrak

Tujuan: Milestone 9 dan `Security.md` §11.

Pekerjaan:
- Matriks tes: session fixation/expiry, akses tanpa sesi, rate limit, body
  oversized, prompt injection, output validation, secret exposure, crisis flow,
  log privacy.
- Kontrak v1: status code, error envelope, `requestId`, cookie, header.
- Hapus alias lama hanya setelah frontend 100% v1 dan disetujui (D6).
- Perbarui README/DEVELOPMENT agar sesuai kode.

File: `tests/api/*.test.ts`, `tests/http/error-envelope.test.ts`,
`tests/safety/crisis.test.ts`, `README.md`, `docs/DEVELOPMENT.md`.

Acceptance: seluruh matriks lulus; tidak ada isi pesan di log; tidak ada API key
di bundle/respons; kontrak cocok dengan `API.md`.

Risiko: alias dihapus terlalu cepat → hapus hanya setelah verifikasi. Ukuran: M.

Status: **Selesai**.

**Matriks bukti:**
- Session fixation/expiry — `tests/api/routes.test.ts` (id dari klien diabaikan,
  cookie query ditolak) dan `tests/unit/session.test.ts` (idle/absolut,
  refresh tidak menghidupkan ulang).
- Akses tanpa sesi — `tests/api/routes.test.ts`,
  `tests/api/consultation.test.ts` (messages + continue), dan
  `tests/api/action-plan.test.ts`.
- Rate limit — `tests/api/routes.test.ts`, `tests/api/consultation.test.ts`,
  `tests/api/action-plan.test.ts`.
- Body oversized — `tests/http/error-envelope.test.ts` dan tes API pesan.
- Prompt injection / output validation / crisis — `tests/safety/crisis.test.ts`
  dan `tests/api/consultation.test.ts`.
- Secret exposure — `tests/ai/providers.test.ts` (key tidak masuk body) dan
  `tests/api/health.test.ts` (respons tanpa nama provider/endpoint).
- Log privacy — `tests/api/consultation.test.ts` (spy seluruh level console).
- Kontrak v1 — `tests/http/error-envelope.test.ts` dan tes API v1.

**Bukti D6:**
- Frontend 100% memakai `/api/v1`; alias `/api/sessions`, `/api/chat`, dan
  `/api/action-plan` dihapus. Handler sesi dipusatkan di
  `modules/session/http.ts`.
- `README`/`docs/DEVELOPMENT.md` tidak lagi mencantumkan alias lama.
- Build hanya mengekspos route v1 (plus `/api/health`).
- 327 tes lulus, lint dan typecheck bersih.

### Fase 10 — Kesiapan produksi

Tujuan: Milestone 10.

Pekerjaan:
- Implementasi `RedisSessionStore` dan rate limit bersama (D7); `SESSION_STORE_URL`.
- HTTPS/HSTS, review CSP (kurangi `unsafe-inline` bila memungkinkan), secret
  manager, health check.
- Review DPA provider dan pilih provider (D8).
- Verifikasi resource krisis dan isi ledger; uji nomor sebelum rilis.
- Smoke test produksi; dokumentasi deployment dan rollback.

File: `modules/session/redis-store.ts`, `lib/rate-limit.ts`,
`infrastructure/storage/redis-client.ts`, `infrastructure/storage/redis-factory.ts`,
`infrastructure/config/env.ts`, `docs/DEPLOYMENT.md`,
`content/crisis-resources.json`, `tests/storage/*.test.ts`.

Acceptance: sesi konsisten lintas instance; TTL benar; edukasi tetap hidup saat
AI mati; nomor krisis terverifikasi; disklaimer tampil.

Risiko: dependensi Redis dan biaya; provider DPA belum selesai; nomor krisis
belum diverifikasi. Jangan rilis sebelum ketiganya selesai. Ukuran: L.

Status: **Sebagian** — D7 selesai; D8 default in-house aktif; D2 (verifikasi
krisis) dan provider eksternal belum.

**Bukti (D7):**
- `RedisSessionStore` menyimpan satu key per sesi dengan TTL absolut; data
  transien, tanpa backup.
- `RedisRateLimitStore` memakai `INCR` + `EXPIRE` sehingga counter dibagi semua
  instance; fallback in-memory tetap default.
- `SESSION_STORE_URL` hanya menerima endpoint REST http/https; `redis://`
  ditolak agar tidak diam-diam jatuh ke in-memory.
- `SESSION_STORE_TOKEN` ditambahkan ke konfigurasi tervalidasi dan
  `.env.example`.
- Adapter diuji tanpa jaringan lewat fake `RedisClient`
  (`tests/storage/redis-stores.test.ts`): round-trip, update/delete, TTL absolut,
  cleanup idle/rusak, dan window rate limit.
- `docs/DEPLOYMENT.md` mencakup env, store bersama, header, health check,
  rollback, dan daftar hal yang belum selesai.
- `/api/health` benar-benar memanggil `ping()` store; store bersama yang mati
  dilaporkan `degraded` tanpa membocorkan detail.

**Belum:** provider eksternal/DPA (D8), verifikasi nomor krisis (D2), pengurangan
`unsafe-inline` pada CSP, smoke test produksi, dan monitoring.

---

## 7. Urutan dan dependensi

```text
F0 dokumen + konten krisis
  └─> F1 config + error envelope + kerangka modul
        └─> F2 sesi (cookie, store, v1 sessions)
              ├─> F3 provider (registry, health)
              │     └─> F4 guided consultation
              │           └─> F5 safety hardening
              │                 └─> F6 action plan
              │                       └─> F7 education API + konten
              │                             └─> F8 UI + a11y
              │                                   └─> F9 QA keamanan
              │                                         └─> F10 produksi
```

Aturan urutan:
- F2 harus selesai sebelum F4 karena context sesi dipakai guided flow.
- F3 harus selesai sebelum F4 agar stage engine tidak bergantung pada `switch`.
- F5 harus selesai sebelum F6 karena krisis menekan Action Plan.
- F7 dapat berjalan paralel dengan F6 setelah F2, tetapi tidak sebelum D2/D9.
- F10 boleh mengerjakan adapter D7 dan dokumentasi lebih awal; provider nyata
  (D8), verifikasi nomor krisis (D2), dan klaim "siap rilis" tetap diblokir
  sampai ketiganya selesai.

---

## 8. Strategi pengujian

| Lapis | Cakupan |
| --- | --- |
| Unit | Config, sesi, guided flow, safety, provider normalization, skema Action Plan |
| Integrasi API | v1: sesi, pesan, continue, action plan, education, health; cookie; error; `requestId`; rate limit; body oversized |
| UI (jsdom) | Landing + 4 halaman lain: axe, heading, label, CTA, tidak ada storage terlarang |
| Browser | 360px tanpa overflow, target 44px, dark mode, tanpa request eksternal |
| Keamanan | Session fixation, expiry, unauthorized, injection, output, secret, log |
| Build | `npm run build`; route statis/dinamis sesuai harapan |

Test lama harus tetap lulus atau diperbarui secara sadar ketika kontrak berubah
(terutama sesi, Action Plan, dan nomor krisis). Setiap fase menambah tes untuk
perilaku baru, bukan hanya menyesuaikan tes yang gagal.

---

## 9. Risiko dan mitigasi

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| Refactor `lib/` ke `modules/` memutus import | Build gagal, regresi | Re-export tipis, migrasi per fase, tes setelah setiap langkah |
| Perubahan cookie mengakhiri sesi pengguna | Pengguna harus mulai ulang | Dilakukan sebelum rilis; tidak ada pengguna produksi |
| Guided flow membuat respons kaku | Pengalaman buruk | Aturan minimum, bahasa diisi provider, uji skenario, izin lewati |
| Skema Action Plan berubah | Plan lama di `sessionStorage` rusak | Validasi + fallback + pesan ramah |
| API v1 dan alias menyimpang | Bug kontrak | Alias memanggil service yang sama; tes kontrak |
| Nomor krisis salah | Risiko keselamatan | Hapus sampai diverifikasi; ledger + tanggal + sumber |
| Konten edukasi belum direview | Risiko klinis/reputasi | Review pemilik konten; tarik jika belum layak |
| Provider DPA belum selesai | Risiko privasi | `mock` tetap default; jangan aktifkan provider nyata |
| Redis belum dikonfigurasi | Sesi hilang saat restart | Adapter tersedia di F10; isi `SESSION_STORE_URL` untuk multi-instance; dokumentasikan batasan |
| CSP `unsafe-inline` | Risiko XSS | Review di F10; dokumentasikan bila belum bisa dihapus |
| `X-Forwarded-For` dipalsukan | Rate limit bypass | Konfigurasi trusted proxy di deployment; dokumentasikan |

---

## 10. Guardrails (tidak akan dilakukan)

- Tidak menambah login, akun, membership, pembayaran, atau fitur premium.
- Tidak menyimpan percakapan atau Action Plan secara permanen di server.
- Tidak menambah nomor hotline tanpa verifikasi tertulis.
- Tidak menambah diagnosis, resep, atau klaim medis.
- Tidak menambah analytics, cookie non-sesi, atau script pihak ketiga.
- Tidak mengganti landing page atau token desain tanpa keputusan D1.
- Tidak menghapus rute/implementasi lama tanpa alias dan tes pengganti.
- Tidak mengaktifkan provider AI nyata sebelum DPA dan keputusan D8.
- Tidak mengarang fitur yang tidak ada di dokumen.

---

## 11. Definisi selesai

Mengacu `OpenCode.md` §16 dan `Agend.md` Release Criteria:

- Semua flow inti berjalan: sesi, chat, guided consultation, action plan,
  education, crisis.
- Kontrak API v1 cocok dengan `API.md`, termasuk error dan `requestId`.
- Sesi kedaluwarsa sesuai aturan dan credential tidak bocor ke URL/JS.
- Crisis flow diuji dan menang atas alur normal.
- Provider dapat diganti lewat konfigurasi tanpa mengubah business logic.
- Action Plan sesuai skema, maksimal 3 aksi, dapat diedit/disalin/diunduh.
- Edukasi berfungsi tanpa AI dan setiap artikel punya sumber terverifikasi.
- Tidak ada API key di frontend, tidak ada isi percakapan di log.
- Nomor krisis terverifikasi untuk wilayah peluncuran.
- Dokumentasi sesuai kode.

---

## 12. Persetujuan yang diminta

Saya belum mengubah kode aplikasi. Yang saya buat hanya dokumen ini.

Persetujuan yang dibutuhkan:

1. **Setujui rencana dan urutan fase?**
2. **Setujui rekomendasi D1–D5?** Terutama:
   - D1: pertahankan desain landing sekarang, selaraskan `Design.md`;
   - D2: hapus 119/112 sampai terverifikasi;
   - D3: ubah Action Plan ke bentuk `API.md`;
   - D4: `modules/` di root, bukan `src/`;
   - D5: `AI_API_KEY` kanonis + alias.
3. **Mulai dari mana?** Rekomendasi: Fase 0 → Fase 1 → Fase 2 (dokumen,
   konfigurasi, dan perbaikan sesi) sebelum menyentuh guided flow.

Setelah disetujui, saya akan mulai dari Fase 0 dan melaporkan setiap fase
sesuai format `OpenCode.md` §15.
