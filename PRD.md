# Product Requirements Document (PRD)
# Temara

Version: 1.0  
Status: Implementation Specification

## 1. Product Overview

Temara adalah platform konsultasi dan edukasi kesehatan mental berbasis AI.

Pengguna dapat menceritakan permasalahan, mengeksplorasi perasaan, memahami kemungkinan faktor yang berkontribusi, dan mendapatkan rekomendasi langkah awal.

Temara tidak melakukan diagnosis medis dan tidak menggantikan tenaga profesional.

## 2. Product Vision

Menyediakan ruang awal yang aman dan mudah diakses bagi orang yang ingin mulai memahami kondisi emosional dan permasalahan hidupnya.

## 3. Brand Identity

Nama: Temara

Tagline: Kamu Bisa Mulai dengan Bercerita.

Karakter:
- Empatik.
- Hangat.
- Aman.
- Tidak menghakimi.
- Sederhana.
- Terpercaya.

## 4. Product Goals

- Memungkinkan konsultasi tanpa registrasi.
- Menyediakan percakapan AI yang terarah.
- Mengurangi pertanyaan berulang.
- Memberikan rekomendasi yang relevan.
- Menghasilkan Action Plan yang dapat ditinjau pengguna.
- Melindungi privasi percakapan.
- Menyediakan edukasi tanpa ketergantungan terhadap AI.

## 5. Non-Goals

Temara bukan:
- Aplikasi diagnosis gangguan mental.
- Layanan psikoterapi profesional.
- Layanan resep obat.
- Platform rekam medis.
- Platform komunitas publik.
- Layanan darurat.
- Platform penyimpanan riwayat konsultasi permanen.

## 6. Target Users

Pengguna yang:
- Ingin menceritakan permasalahan pribadi.
- Ingin memahami emosi dan situasi yang dialami.
- Membutuhkan panduan awal.
- Ingin mempelajari kesehatan mental.
- Belum siap melakukan konsultasi langsung dengan profesional.

## 7. Functional Requirements

### FR-01 Anonymous Session

Pengguna dapat memulai konsultasi tanpa:
- Email.
- Nomor telepon.
- Password.
- Akun.
- Profil permanen.

Sistem membuat session ID acak yang tidak mengandung identitas pengguna.

### FR-02 AI Conversation

Pengguna dapat:
- Mengirim pesan.
- Menerima respons AI.
- Melanjutkan percakapan.
- Mengakhiri sesi.

### FR-03 Guided Consultation

Konsultasi memiliki tujuh tahapan:

1. Opening
2. Understanding
3. Exploration
4. Reflection
5. Recommendation
6. Action Plan
7. Closing

Tahapan bersifat adaptif dan tidak harus diselesaikan seluruhnya.

### FR-04 Context Management

Sistem menjaga konteks percakapan selama sesi aktif.

Ketentuan:
- Menghindari pertanyaan berulang.
- Menggunakan ringkasan konteks.
- Menghindari pengumpulan informasi yang tidak diperlukan.
- Mengizinkan pengguna mengoreksi ringkasan AI.

### FR-05 Follow-up Questions

AI mengajukan pertanyaan lanjutan satu per satu.

Pertanyaan harus:
- Relevan.
- Tidak menghakimi.
- Tidak memaksa.
- Tidak mengulang informasi yang sudah diberikan.

### FR-06 Emotional Exploration

AI membantu pengguna mengeksplorasi:
- Emosi.
- Situasi pemicu.
- Konteks permasalahan.
- Kebutuhan pengguna.
- Kemungkinan faktor yang berkontribusi.

Faktor yang dibahas harus dinyatakan sebagai kemungkinan, bukan fakta atau diagnosis.

### FR-07 Recommendations

Rekomendasi harus:
- Praktis.
- Realistis.
- Tidak berlebihan.
- Relevan dengan cerita pengguna.
- Tidak menggantikan bantuan profesional.

### FR-08 Personalized Action Plan

Action Plan dapat berisi:
- Ringkasan netral.
- Kemungkinan faktor yang berkontribusi.
- Kekuatan dan dukungan pengguna.
- Maksimal tiga tindakan awal.
- Ide self-care.
- Pertanyaan refleksi.
- Saran bantuan profesional bila diperlukan.
- Disclaimer.

Pengguna dapat:
- Melihat.
- Mengedit.
- Menyalin.
- Mengunduh.

Action Plan tidak disimpan permanen oleh server.

### FR-09 Educational Content

Konten edukasi tetap tersedia ketika AI tidak aktif.

Konten harus:
- Memiliki sumber yang dapat diverifikasi.
- Tidak memberikan diagnosis.
- Tidak menjanjikan hasil klinis.
- Menggunakan bahasa sederhana.

### FR-10 Flexible Provider

Backend mendukung beberapa provider AI melalui interface yang seragam.

Mengganti provider tidak boleh mengharuskan perubahan pada:
- Frontend.
- Consultation Engine.
- Business Flow.
- Action Plan Engine.

### FR-11 Crisis Handling

Jika terdeteksi indikasi krisis:
- Hentikan alur konsultasi normal.
- Prioritaskan keselamatan.
- Berikan respons empatik.
- Tanyakan apakah terdapat bahaya langsung jika diperlukan.
- Dorong pengguna menghubungi orang tepercaya atau bantuan darurat setempat.
- Jangan menghasilkan rekomendasi biasa sebagai pengganti penanganan krisis.

### FR-12 Session Expiry

Ketentuan:
- Idle expiry: 30 menit.
- Maximum lifetime: 2 jam.
- Session yang kedaluwarsa tidak dapat dilanjutkan.
- Data sementara dihapus setelah kedaluwarsa.

## 8. Non-Functional Requirements

### Performance
- Respons UI harus tetap interaktif.
- Request AI memiliki timeout.
- Endpoint harus membatasi ukuran payload.

### Reliability
- Kegagalan AI tidak boleh merusak halaman edukasi.
- Provider error harus ditangani secara konsisten.

### Security
- API key hanya di backend.
- Session ID menggunakan random cryptographic identifier.
- Tidak mencatat isi percakapan dalam application logs.

### Accessibility
- Navigasi keyboard.
- Kontras warna memadai.
- Label input jelas.
- Fokus keyboard terlihat.
- UI dapat digunakan pada perangkat mobile.

## 9. Acceptance Criteria

Produk dianggap memenuhi spesifikasi awal apabila:

- Pengguna dapat memulai sesi anonim.
- Pengguna dapat berkonsultasi tanpa registrasi.
- Session kedaluwarsa sesuai aturan.
- Guided Consultation berjalan adaptif.
- Crisis flow mengalahkan alur normal.
- AI provider dapat diganti melalui konfigurasi.
- Action Plan dapat dihasilkan dan disalin.
- Action Plan tidak disimpan permanen di server.
- Halaman edukasi tetap berfungsi tanpa AI.
- Tidak terdapat API key di bundle frontend.
- Tidak terdapat isi percakapan dalam log aplikasi.

## 10. Product Constraints

- Tidak ada login.
- Tidak ada membership.
- Tidak ada pembayaran.
- Tidak ada premium features.
- Tidak ada penyimpanan percakapan permanen.
- Tidak ada diagnosis medis.
- Tidak ada resep obat.
- Tidak ada nomor hotline yang dibuat tanpa verifikasi.
