# Deployment

Panduan ini hanya mencakup hal yang **sudah diimplementasikan** di repositori.
Item yang masih bergantung pada keputusan eksternal ditandai jelas di bagian
akhir.

## 1. Prasyarat

- Node.js versi yang sama dengan CI, dan `npm ci`.
- `APP_URL` publik dengan HTTPS. Cookie sesi memakai `Secure` di production.
- Secret manager untuk `AI_API_KEY` dan `SESSION_STORE_TOKEN` (jangan pernah
  memakai variabel `NEXT_PUBLIC_*`).
- Untuk lebih dari satu instance: endpoint **Redis-compatible REST**
  (misalnya Upstash). Aplikasi tidak membuka koneksi TCP Redis sendiri.

## 2. Variabel lingkungan

Seluruh nilai divalidasi sekali oleh `infrastructure/config/env.ts`. Nilai yang
tidak valid menggagalkan startup dengan pesan yang hanya menyebut nama variabel,
bukan isi rahasianya.

| Variabel | Wajib | Default | Catatan |
|---|---|---|---|
| `NODE_ENV` | ya | `development` | Set `production` saat deploy. |
| `APP_URL` | ya | `http://localhost:3000` | URL publik, harus HTTPS. |
| `SESSION_IDLE_TTL_SECONDS` | tidak | `1800` | Idle window. |
| `SESSION_MAX_TTL_SECONDS` | tidak | `7200` | Batas absolut; tidak boleh lebih kecil dari idle. |
| `SESSION_STORE_URL` | multi-instance | kosong | Endpoint REST `https://…`, bukan `redis://`. |
| `SESSION_STORE_TOKEN` | jika URL diisi | kosong | Bearer token, server-side saja. |
| `AI_PROVIDER` | tidak | `saya-sendiri` | In-house, tanpa jaringan/API key. Provider eksternal menunggu review DPA (D8). `mock` hanya untuk demo. |
| `AI_API_KEY` | jika provider nyata | kosong | Server-side saja. |
| `AI_MODEL` | tidak | default provider | — |
| `AI_TIMEOUT_MS` | tidak | `30000` | 1.000–120.000. |
| `AI_MAX_OUTPUT_TOKENS` | tidak | `1200` | 64–8.192. |
| `RATE_LIMIT_MAX` | tidak | `20` | Per IP + sesi per window. |
| `RATE_LIMIT_WINDOW_SECONDS` | tidak | `60` | 1–3.600. |
| `MAX_MESSAGE_CHARS` | tidak | `4000` | Batas satu pesan. |
| `MAX_REQUEST_BYTES` | tidak | `16384` | Harus lebih besar dari batas pesan. |

## 3. Penyimpanan sesi dan rate limit

`SESSION_STORE_URL` kosong berarti adapter in-memory: satu proses, data hilang
saat restart, dan **tidak aman untuk lebih dari satu instance**.

Dengan `SESSION_STORE_URL` diisi:

- `RedisSessionStore` menyimpan satu key per sesi dengan TTL = sisa umur absolut.
- Rate limit memakai counter `INCR` yang sama di semua instance.
- Key memakai prefix `temara:session:` dan `temara:ratelimit:`.
- Isi sesi adalah JSON transien (pesan, status krisis, tahap konsultasi) dan
  kedaluwarsa otomatis; tidak ada backup jangka panjang.

Adapter hanya memakai REST (`GET`, `SET … EX`, `INCR`, `EXPIRE`, `TTL`, `SCAN`,
`DEL`, `PING`). URL `redis://` ditolak dengan error yang jelas agar tidak
diam-diam jatuh ke in-memory.

Verifikasi cepat setelah mengisi URL:

```bash
npm run build
npm start
curl -i "$APP_URL/api/health"
```

`services.sessionStore` harus `ok`, dan dua instance harus melihat sesi yang
sama.

## 4. Header keamanan

`next.config.ts` mengirim header berikut untuk semua path:

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` (camera, microphone, geolocation, payment dimatikan)
- `Cross-Origin-Opener-Policy: same-origin`

Saat `NODE_ENV=production` ditambahkan:

- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `Content-Security-Policy` dengan `frame-ancestors 'none'`, `object-src 'none'`,
  dan `connect-src 'self'`.

HSTS hanya berlaku bila trafik benar-benar melewati HTTPS. Pastikan TLS
diterminasi di platform/proxy sebelum mengaktifkan production.

**CSP masih memakai `'unsafe-inline'` untuk `script-src` dan `style-src`.**
Pengurangan `unsafe-inline` memerlukan nonce/hash dan pengujian ulang; jangan
mengklaim CSP ketat sebelum itu selesai.

## 5. Health check

`GET /api/health` (dan `GET /api/v1/health`) mengembalikan status komponen tanpa
nilai konfigurasi, nama provider, data sesi, atau secret:

```json
{
  "status": "ok",
  "service": "temara",
  "services": {
    "application": "ok",
    "sessionStore": "ok",
    "aiProvider": "ok"
  }
}
```

Gunakan endpoint ini untuk liveness probe. Endpoint tidak membaca isi
percakapan.

## 6. Urutan deploy

1. Set secret dan variabel lingkungan (termasuk `SESSION_STORE_URL` bila
   multi-instance).
2. `npm ci && npm run lint && npm run typecheck && npm test && npm run build`.
3. Deploy artefak build.
4. Cek `/api/health`, lalu buat sesi baru dan kirim satu pesan.
5. Pastikan tidak ada isi pesan di log dan tidak ada API key di bundle klien.

## 7. Rollback

- Kembalikan ke artefak build sebelumnya; skema sesi tidak berubah antar rilis.
- Bila masalah berasal dari store bersama, kosongkan key `temara:session:*` dan
  `temara:ratelimit:*` untuk memaksa sesi baru. Ini mengakhiri semua sesi aktif.
- Saat rollback darurat, gunakan `AI_PROVIDER=saya-sendiri` atau `mock`; jangan
  beralih ke provider eksternal yang belum menjalani review DPA.

## 8. Belum selesai (jangan diklaim selesai)

- **D8:** default kini `saya-sendiri` (in-house, tanpa jaringan). Provider AI
  eksternal tetap menunggu review DPA, retensi, dan lokasi pemrosesan. UI wajib
  melabeli provider berbasis aturan secara jujur.
- **D2:** nomor bantuan krisis belum diverifikasi; ledger sengaja kosong.
- **CSP ketat:** masih ada `'unsafe-inline'`.
- **Smoke test produksi:** belum dijalankan karena belum ada lingkungan produksi.
- **Monitoring/alerting:** belum dikonfigurasi; logging aplikasi hanya error
  generik tanpa isi percakapan.
