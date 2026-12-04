# Temara

**Kamu Bisa Mulai dengan Bercerita.**

Temara adalah platform konsultasi dan edukasi kesehatan mental berbasis AI yang menyediakan ruang bercerita secara anonim, aman, dan tidak menghakimi.

## 1. Tujuan Proyek

Membangun platform konsultasi yang:
- Dapat digunakan tanpa membuat akun.
- Tidak mewajibkan pembayaran.
- Menggunakan Guided Consultation.
- Mendukung beberapa AI provider melalui Flexible Provider Architecture.
- Menyediakan Personalized Action Plan.
- Menyediakan konten edukasi meskipun AI tidak tersedia.
- Tidak menyimpan riwayat percakapan secara permanen.

## 2. Dokumen Proyek

| Dokumen | Keterangan |
|---|---|
| PRD.md | Kebutuhan dan spesifikasi produk |
| Security.md | Keamanan dan privasi |
| Architecture.md | Arsitektur aplikasi |
| API.md | Kontrak API |
| Business_Flow.md | Alur bisnis konsultasi |
| Design.md | Identitas visual dan UI/UX |
| OpenCode.md | Instruksi AI coding agent |
| Agend.md | Roadmap pengembangan |

## 3. Prinsip Utama

1. Anonymous by default.
2. Privacy by design.
3. Empathy before advice.
4. Safety before recommendation.
5. No medical diagnosis.
6. No medication prescription.
7. No permanent conversation storage.
8. AI provider must be replaceable.
9. Education remains accessible without AI.

## 4. Aturan Sesi

- Idle expiration: 30 menit.
- Maximum session lifetime: 2 jam.
- Percakapan disimpan sementara.
- Session berakhir ketika masa berlaku habis.
- Action Plan tidak disimpan permanen di server.

## 5. Development Setup

Persyaratan:
- Node.js versi LTS yang kompatibel dengan framework.
- Package manager.
- Redis-compatible REST endpoint (opsional; wajib untuk deployment multi-instance — lihat `docs/DEPLOYMENT.md`).
- API key AI provider jika fitur konsultasi AI akan diaktifkan.

Instalasi:

```bash
npm install
```

Salin konfigurasi:

```bash
cp .env.example .env.local
```

Jalankan aplikasi:

```bash
npm run dev
```

## 6. Environment Variables

```env
NODE_ENV=development
APP_URL=http://localhost:3000

SESSION_IDLE_TTL_SECONDS=1800
SESSION_MAX_TTL_SECONDS=7200

SESSION_STORE_URL=

AI_PROVIDER=mock
AI_API_KEY=
AI_MODEL=

AI_TIMEOUT_MS=30000
AI_MAX_OUTPUT_TOKENS=1200

RATE_LIMIT_MAX=20
RATE_LIMIT_WINDOW_SECONDS=60
```

Jangan menyimpan API key di frontend atau repository.

## 7. Development Priority

1. Foundation dan project setup.
2. Anonymous session.
3. Temporary storage.
4. Consultation API.
5. Guided Consultation Engine.
6. Safety Engine.
7. AI Provider Adapter.
8. Action Plan.
9. Education.
10. UI/UX.
11. Testing.
12. Deployment.

## 8. Important Disclaimer

Temara bukan layanan diagnosis atau pengobatan kesehatan mental.

Temara tidak menggantikan psikolog, psikiater, dokter, atau layanan darurat.

Jika pengguna berada dalam situasi berbahaya atau berisiko menyakiti diri sendiri maupun orang lain, sistem harus memprioritaskan keselamatan dan mendorong pengguna menghubungi bantuan manusia yang sesuai.
