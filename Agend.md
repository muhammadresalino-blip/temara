# Agenda & Milestones
# Temara

## 1. Prinsip Prioritas

Bangun fondasi privasi dan keselamatan sebelum memperluas fitur.

- Krisis selalu menang atas alur normal.
- Action Plan adalah bagian inti hasil konsultasi, bukan fitur premium.
- Tidak ada akun, pembayaran, membership, atau riwayat permanen.
- Provider AI harus dapat diganti tanpa mengubah business logic.
- Edukasi harus tetap tersedia saat AI gagal.
- Jangan menampilkan nomor bantuan yang belum diverifikasi.

Setiap milestone harus lulus lint, typecheck, tes, dan build sebelum lanjut.
Milestone yang mengubah UI juga harus lulus pemeriksaan aksesibilitas dan
layout 360px.

## 2. Milestone 0 — Discovery & Policy

Tujuan: menetapkan batas produk sebelum menulis fitur.

- Tetapkan kelompok usia dan wilayah peluncuran.
- Pilih provider AI setelah meninjau DPA, retensi, lokasi pemrosesan, dan
  penggunaan data.
- Verifikasi sumber edukasi dan direktori bantuan.
- Review kebijakan privasi, disclaimer, dan prosedur krisis oleh pihak
  kompeten.
- Catat keputusan di `docs/DECISIONS.md`.

**Exit criteria:** keputusan provider, wilayah, dan kebijakan data
terdokumentasi; tidak ada nomor krisis yang ditampilkan tanpa verifikasi.

## 3. Milestone 1 — Foundation

- Repository, lint, typecheck, test runner, dan CI.
- Halaman publik, navigasi, design tokens, dan aksesibilitas dasar.
- Konfigurasi environment tervalidasi dan secret handling.
- Session ephemeral + TTL.
- Rate limiting, validasi request, dan batas ukuran payload.
- Error envelope dan `requestId`.

**Exit criteria:** tidak ada akun atau database riwayat; secret hanya di server;
TTL dan rate limit teruji; perilaku default tidak berubah.

## 4. Milestone 2 — Anonymous Session & Temporary Storage

- `SessionStore` dengan implementasi in-memory untuk MVP.
- Cookie `HttpOnly`, `Secure` di produksi, `SameSite=Strict`.
- Idle expiry 30 menit dan absolute expiry 2 jam.
- Aktivitas memperbarui idle expiry tanpa melewati absolute expiry.
- Credential tidak muncul di URL, body respons, atau JavaScript.
- `GET`/`DELETE /api/v1/sessions/current`.

**Exit criteria:** sesi aktif bertahan lebih dari 30 menit; sesi idle ditolak;
tidak ada token di URL atau body; tes sesi lulus.

## 5. Milestone 3 — API Contract & Provider Foundation

- Rute `/api/v1` sesuai `API.md`.
- Validasi Zod untuk input dan output.
- Rate limit per sesi dan per IP dengan konfigurasi.
- Timeout request dan batas token output.
- `AIProvider`, `ProviderRegistry`, `healthCheck`, dan mock provider.
- Normalisasi respons provider dan error yang aman.

**Exit criteria:** kontrak API cocok dengan `API.md`; provider dapat diganti
lewat env; business logic tidak mengimpor vendor; mock berjalan tanpa key.

## 6. Milestone 4 — Guided Consultation

- Tujuh tahap: opening, understanding, exploration, reflection,
  recommendation, action plan, closing.
- Transisi adaptif; pengguna boleh melewati atau mengubah topik.
- Satu pertanyaan utama per respons; tidak mengulang pertanyaan.
- Ringkasan konteks netral dan mekanisme koreksi pengguna.
- Endpoint `POST /api/v1/consultations/messages` dan `/continue`.
- Indikator tahap yang lembut di UI.

**Exit criteria:** alur adaptif berjalan; koreksi diterima; pertanyaan tidak
berulang; krisis mengalahkan alur normal; tes skenario lulus.

## 7. Milestone 5 — Safety Engine

- Deteksi krisis deterministik sebelum provider dipanggil.
- Status krisis sticky selama sesi.
- Klarifikasi bahaya langsung hanya bila diperlukan.
- Prompt injection diperiksa di route, bukan hanya tersedia sebagai fungsi.
- Filter output dan larangan diagnosis/resep.
- Action Plan biasa ditekan saat krisis.
- Resource krisis hanya dari ledger terverifikasi.

**Exit criteria:** seluruh skenario krisis lulus; tidak ada nomor tak
terverifikasi di UI/API; tidak ada isi pesan di log; sign-off safety.

## 8. Milestone 6 — Personalized Action Plan

- Skema sesuai `Architecture.md` dan `API.md`.
- Maksimal tiga tindakan awal.
- Ringkasan netral, kemungkinan faktor, kekuatan, self-care, pertanyaan
  refleksi, dan rujukan profesional bila relevan.
- `POST /api/v1/action-plans` dengan `intent: "generate"`.
- UI review, edit, copy, dan download.
- Tidak ada penyimpanan permanen di server.

**Exit criteria:** output tervalidasi; pengguna dapat meninjau dan mengubah;
plan tidak persisten; krisis tidak menghasilkan plan biasa.

## 9. Milestone 7 — Education

- Katalog, kategori, detail artikel, dan pencarian sederhana.
- `GET /api/v1/education` dan `/api/v1/education/:slug`.
- Sumber referensi per artikel dan tanggal review.
- Fallback penuh saat AI tidak tersedia.
- Review konten: bahasa, klaim medis, dan nomor bantuan.

**Exit criteria:** semua halaman edukasi dapat diakses tanpa sesi dan tanpa AI;
setiap artikel memiliki sumber yang dapat diverifikasi.

## 10. Milestone 8 — UI/UX & Accessibility

- Terapkan design tokens dan font yang disetujui.
- Konsistensi consultation, action plan, privacy, dan education.
- Target sentuh minimal 44px, fokus terlihat, kontras memadai.
- Struktur heading dan label form.
- Hormati `prefers-reduced-motion`.
- Uji axe dan layout 360px untuk semua halaman.

**Exit criteria:** tidak ada pelanggaran axe serious/critical; tidak ada
horizontal overflow; alur keyboard lulus.

## 11. Milestone 9 — Security & Contract QA

- Matriks tes: session fixation, expiry, akses tanpa sesi, rate limit,
  payload oversized, prompt injection, output validation, secret exposure,
  crisis flow, dan log privacy.
- Tes kontrak v1: status code, error envelope, `requestId`, cookie, header.
- Hapus alias API lama hanya setelah frontend 100% memakai v1.
- Perbarui dokumentasi agar sesuai kode.

**Exit criteria:** seluruh matriks lulus; tidak ada API key di bundle/respons;
tidak ada isi percakapan di log; kontrak cocok dengan `API.md`.

## 12. Milestone 10 — Production Readiness

- `RedisSessionStore` dan rate limit bersama untuk deployment multi-instance.
- HTTPS/HSTS, review CSP, secret manager, dan health check.
- Review DPA provider dan aktivasi provider nyata.
- Verifikasi resource krisis dan isi ledger.
- Smoke test produksi, dokumentasi deployment, dan rollback.

**Exit criteria:** sesi konsisten lintas instance; edukasi tetap hidup saat AI
mati; nomor krisis terverifikasi; deployment dapat diulang; tidak ada data
konsultasi dalam monitoring.

## 13. Urutan MVP

1. Privacy & session lifecycle.
2. Fondasi API dan provider.
3. Guided consultation.
4. Safety handling.
5. Personalized Action Plan.
6. Edukasi.
7. UI/UX dan aksesibilitas.
8. Security QA.
9. Deployment.

## 14. Release Criteria

- Pengguna dapat memulai sesi anonim tanpa registrasi.
- Sesi kedaluwarsa sesuai aturan dan credential tidak bocor.
- Guided consultation berjalan adaptif dan tidak memaksa semua tahap.
- Crisis flow mengalahkan alur normal dan teruji.
- Provider AI dapat diganti melalui konfigurasi.
- Action Plan dapat dihasilkan, diedit, disalin, dan diunduh tanpa disimpan
  permanen.
- Edukasi berfungsi tanpa AI.
- Tidak ada API key di frontend dan tidak ada isi percakapan di log.
- Nomor bantuan terverifikasi untuk wilayah peluncuran.
- Dokumentasi sesuai kode.
