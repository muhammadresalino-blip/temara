# Decisions

Catatan keputusan arsitektur dan produk. Setiap keputusan yang mengubah
kontrak, keamanan, atau tampilan harus dicatat di sini sebelum implementasi.

Tanggal: 3 Desember 2026

## D1 — Design source of truth

**Keputusan:** Landing page yang sudah diimplementasikan menjadi sumber
kebenaran visual. `Design.md` diselaraskan dengan token dan font tersebut
(Bricolage Grotesque, Figtree, palet `#256b68` / `#f7fafc`), bukan sebaliknya.

**Alasan:** Landing sudah disetujui, teruji, dan lolos audit aksesibilitas.
Migrasi ke palet/font lain akan menyentuh semua halaman dan tes kontras tanpa
manfaat fungsional.

**Konsekuensi:** Tidak ada palet kedua. Perubahan token harus melalui
`app/globals.css` dan `Design.md` bersamaan.

## D2 — Nomor bantuan krisis

**Keputusan:** Hapus semua nomor yang belum terverifikasi (119, 112) dari UI,
README, dan artikel. Tampilkan arahan umum: layanan darurat setempat atau orang
yang dipercaya. Nomor hanya boleh kembali setelah ada entri
`status: "VERIFIED"` di `content/crisis-resources.json` dengan sumber dan
tanggal verifikasi.

**Alasan:** Keselamatan pengguna lebih penting daripada kelengkapan nomor.
Nomor yang salah atau tidak relevan dapat membahayakan.

**Konsekuensi:** Verifikasi nomor adalah gate rilis (Fase 5/10). Artikel
`content/education/mencari-bantuan.md` tidak boleh memuat klaim nomor sebelum
review selesai. Prosedur dan worksheet ada di `docs/CRISIS_VERIFICATION.md`.

## D3 — Skema Action Plan

**Keputusan:** Action Plan mengikuti `API.md` dan `Architecture.md`:
`title`, `summary`, `possibleFactors`, `strengths`, `actions[{title,
description}]`, `selfCare`, `reflectionQuestions`, `professionalSupport:
string | null`, `disclaimer`.

**Alasan:** API adalah kontrak publik; UI dan tes menyesuaikan kontrak, bukan
sebaliknya.

**Konsekuensi:** Perubahan dilakukan di Fase 6. Plan lama di `sessionStorage`
divalidasi dan ditampilkan dengan pesan ramah bila tidak kompatibel.

## D4 — Struktur direktori

**Keputusan:** Gunakan `modules/`, `ai/`, dan `infrastructure/` di root repo.
Tidak migrasi ke `src/`.

**Alasan:** `Architecture.md` menyebut struktur sebagai saran. Migrasi ke
`src/` menambah risiko dan tidak memberi nilai produk.

**Konsekuensi:** Modul lama di `lib/` menjadi re-export tipis selama transisi.
Tidak ada pemindahan logika sekaligus.

## D5 — Nama environment variable kunci provider

**Keputusan:** `AI_API_KEY` adalah nama kanonis. `AI_PROVIDER_KEY` tetap
didukung sebagai alias selama transisi, dengan `AI_API_KEY` diprioritaskan.

**Alasan:** Mengikuti dokumentasi tanpa mematahkan deployment lokal yang sudah
ada.

**Konsekuensi:** Alias dihapus setelah Fase 9 dan dokumentasi diperbarui.

## D6 — Rute API lama

**Keputusan:** `/api/sessions`, `/api/chat`, dan `/api/action-plan` menjadi
alias tipis ke service yang sama dengan `/api/v1`. Frontend dimigrasikan ke v1;
alias dihapus setelah QA dan persetujuan.

**Alasan:** Menghindari dua implementasi yang menyimpang dan mencegah
kerusakan selama migrasi.

**Konsekuensi:** Setiap alias wajib memiliki tes kontrak yang sama.

**Status:** Selesai pada Fase 9. Frontend 100% memakai `/api/v1`, alias lama
telah dihapus, dan tes API memanggil route v1 secara langsung.

## D7 — Redis

**Keputusan:** Redis ditunda sampai Fase 10. Interface `SessionStore`
disiapkan sejak Fase 2; implementasi produksi memakai Redis-compatible store.

**Alasan:** MVP berjalan in-memory; menambah dependensi sekarang belum perlu.
Deployment multi-instance tetap tidak boleh dilakukan sebelum adapter tersedia.

**Konsekuensi:** Batasan in-memory didokumentasikan di README/DEVELOPMENT.

**Status:** Adapter selesai pada Fase 10. `RedisSessionStore`,
`RedisRateLimitStore`, dan factory ada di
`modules/session/redis-store.ts`, `lib/rate-limit.ts`, dan
`infrastructure/storage/`. `SESSION_STORE_URL` menerima endpoint REST
(http/https); URL `redis://` ditolak. In-memory tetap default, dan deployment
multi-instance wajib mengisi URL tersebut. Lihat `docs/DEPLOYMENT.md`.

## D8 — Provider AI produksi

**Keputusan:** Default produksi adalah `saya-sendiri` — provider in-house yang
deterministik, tanpa API key, tanpa jaringan, dan tidak mengirim data pengguna
ke pihak ketiga. Provider eksternal (`openai`, `anthropic`, `9router`) tetap
dinonaktifkan sampai review DPA, retensi, lokasi pemrosesan, dan penggunaan data
selesai.

**Alasan:** Data kesehatan mental adalah data sensitif. Provider in-house
memberi respons yang lebih kaya daripada `mock` tanpa memindahkan data ke
vendor mana pun. Provider eksternal tetap butuh kepatuhan yang jelas sebelum
ada trafik nyata.

**Konsekuensi:**
- `mock` tetap tersedia untuk demo eksplisit (`AI_PROVIDER=mock`).
- UI wajib melabeli `saya-sendiri`/`mock` sebagai **berbasis aturan**, bukan
  model AI generatif. Endpoint sesi mengirim `ruleBased` untuk itu.
- Aktivasi provider eksternal tetap menjadi gate rilis, bukan keputusan
  implementasi.

## D9 — Konten edukasi

**Keputusan:** Konten edukasi direview di Fase 7 bersama pemilik konten. Sampai
review selesai, artikel yang memuat klaim tidak akurat atau nomor tak
terverifikasi tidak boleh ditayangkan.

**Alasan:** Konten kesehatan mental membutuhkan akurasi dan bahasa yang aman.

**Konsekuensi:** Setiap artikel wajib punya sumber dan tanggal review sebelum
dinyatakan selesai. Checklist dan status per artikel ada di
`docs/CONTENT_REVIEW.md`.

## D10 — Prettier

**Keputusan:** Prettier ditunda sampai repo stabil. Format file baru mengikuti
gaya sekitarnya; ESLint tetap menjadi gerbang wajib.

**Alasan:** Menghindari diff besar yang mengaburkan perubahan fungsional.

**Konsekuensi:** Ditambahkan setelah Fase 9 bila diperlukan.
