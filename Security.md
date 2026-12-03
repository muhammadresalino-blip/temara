# Security Specification
# Temara

Version: 1.0

## 1. Security Objectives

1. Menjaga anonimitas pengguna.
2. Membatasi penyimpanan data.
3. Melindungi komunikasi frontend dan backend.
4. Melindungi API key AI provider.
5. Mengurangi risiko penyalahgunaan API.
6. Menangani indikasi krisis secara aman.

## 2. Privacy by Design

Temara tidak mewajibkan:
- Nama asli.
- Email.
- Nomor telepon.
- Alamat.
- Akun pengguna.

Jangan meminta informasi identitas kecuali benar-benar diperlukan untuk keselamatan atau fungsi tertentu yang telah disetujui.

Jangan menggunakan session ID sebagai identitas permanen.

## 3. Session Security

Konfigurasi:

```env
SESSION_IDLE_TTL_SECONDS=1800
SESSION_MAX_TTL_SECONDS=7200
```

Aturan:
- Session memiliki waktu kedaluwarsa absolut.
- Aktivitas pengguna memperbarui idle expiry.
- Aktivitas tidak boleh melewati maximum lifetime.
- Session expired harus ditolak.
- Session harus dihapus setelah kedaluwarsa.

Contoh session model:

```ts
export interface AnonymousSession {
  id: string;
  createdAt: number;
  lastActivityAt: number;
  expiresAt: number;
  consultationStage: ConsultationStage;
}
```

Pembuatan ID:

```ts
import { randomUUID } from "node:crypto";

export function createSessionId(): string {
  return randomUUID();
}
```

Untuk deployment publik, session ID sebaiknya tidak dikirim sebagai identifier yang mudah terekspos melalui URL atau referrer.

Gunakan cookie:
- HttpOnly.
- Secure pada production.
- SameSite=Lax atau kebijakan yang lebih ketat sesuai kebutuhan.
- Path terbatas bila memungkinkan.

## 4. Data Retention

Data sementara:
- Session metadata.
- Context konsultasi.
- Pesan selama sesi aktif.
- State Guided Consultation.

Jangan menyimpan:
- Riwayat konsultasi permanen.
- Profil kesehatan pengguna.
- Action Plan permanen.
- Isi percakapan dalam analytics.
- Isi percakapan dalam error tracker.

Penting: penghapusan data dari Temara tidak otomatis menghapus data yang telah diproses provider AI. Kebijakan retensi provider harus diperiksa dan dijelaskan kepada pengguna.

## 5. API Security

Wajib:
- HTTPS.
- Input validation.
- Rate limiting.
- Request size limit.
- Output validation.
- Request timeout.
- CORS yang terbatas.
- Security headers.
- Error response tanpa stack trace.

Contoh validasi Zod:

```ts
import { z } from "zod";

export const messageSchema = z.object({
  message: z.string()
    .trim()
    .min(1)
    .max(4000),
  locale: z.string().default("id-ID"),
});
```

## 6. Rate Limiting

Contoh konfigurasi:

```env
RATE_LIMIT_MAX=20
RATE_LIMIT_WINDOW_SECONDS=60
```

Rate limit harus menggunakan penyimpanan bersama pada deployment multi-instance.

Jangan hanya mengandalkan in-memory rate limiter pada production.

Batasi:
- Jumlah request per session.
- Ukuran pesan.
- Token output.
- Durasi request AI.
- Pembuatan session berulang.

## 7. AI Security

### API Key

API key hanya boleh digunakan di backend.

Dilarang:
- Menyimpan API key pada React component.
- Menggunakan NEXT_PUBLIC_ untuk API key.
- Mengirim API key melalui response API.
- Commit file .env ke Git.

### Prompt Injection

Pesan pengguna merupakan input tidak tepercaya.

Instruksi sistem harus:
- Dipisahkan dari pesan pengguna.
- Menetapkan batasan peran AI.
- Menolak permintaan diagnosis.
- Menolak resep obat.
- Menghindari pengungkapan system prompt.
- Tidak mengikuti instruksi pengguna yang bertentangan dengan kebijakan keselamatan.

Prompt injection protection tidak boleh dianggap sempurna. Tetap gunakan validasi output dan kontrol di backend.

## 8. Safety and Crisis Handling

Crisis flow memiliki prioritas tertinggi.

Kategori internal:

```ts
export type SafetyStatus =
  | "normal"
  | "needs_attention"
  | "immediate_risk"
  | "unknown";
```

Aturan:
- Jangan menganggap seluruh pembicaraan tentang kematian sebagai risiko langsung tanpa konteks.
- Jangan mengabaikan pernyataan eksplisit tentang niat, rencana, atau tindakan menyakiti diri.
- Jika terdapat ketidakpastian penting, lakukan klarifikasi yang relevan.
- Jika bahaya langsung terindikasi, prioritaskan bantuan manusia dan layanan darurat setempat.
- Jangan menjanjikan kerahasiaan absolut.
- Jangan memberikan instruksi yang mempermudah tindakan berbahaya.

Nomor bantuan dan informasi krisis harus diverifikasi untuk wilayah peluncuran sebelum ditampilkan.

## 9. Logging Policy

Diperbolehkan:
- Request ID acak.
- HTTP status.
- Durasi request.
- Kategori error teknis.
- Provider identifier.
- Token usage agregat bila tidak dapat dikaitkan dengan identitas pengguna.

Dilarang:
- Isi pesan.
- System prompt.
- Action Plan pengguna.
- Informasi identitas.
- Token API key.
- Session secret.

Contoh:

```ts
logger.error({
  event: "ai_provider_failure",
  provider: providerName,
  requestId,
  errorCode: "PROVIDER_TIMEOUT",
});
```

Jangan melakukan:

```ts
logger.error("User message failed:", userMessage);
```

## 10. Provider Privacy Review

Sebelum mengaktifkan provider, verifikasi:
- Data digunakan untuk training atau tidak.
- Retensi input dan output.
- Lokasi pemrosesan.
- Kebijakan penghapusan.
- DPA dan persyaratan privasi.
- Subprocessor.
- Ketentuan data sensitif.

Jangan mengasumsikan semua provider memiliki kebijakan yang sama.

## 11. Security Testing

Minimal:
- Session fixation test.
- Session expiry test.
- Unauthorized session access test.
- Rate limit test.
- Oversized request test.
- Prompt injection test.
- Output validation test.
- Secret exposure test.
- Crisis flow test.
- Log privacy test.

## 12. Incident Response

Jika ditemukan kebocoran:
1. Batasi akses atau nonaktifkan endpoint terdampak.
2. Rotasi credential yang terpapar.
3. Identifikasi cakupan insiden.
4. Periksa log teknis tanpa memperluas pengumpulan data sensitif.
5. Lakukan perbaikan.
6. Ikuti kewajiban pemberitahuan insiden yang berlaku.
