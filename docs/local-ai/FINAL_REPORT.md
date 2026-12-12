# FINAL_REPORT — AI Lokal di Browser (Proof of Concept)

Status: PoC selesai dan diuji di browser sungguhan. **Belum siap produksi.**
Tanggal: 2026-12-06.

Dokumen ini merangkum keseluruhan PoC. Detail teknis ada di lima deliverable
yang ditautkan di §9.

---

## 1. Ringkasan eksekutif

Tujuan: menjalankan model bahasa **di perangkat pengunjung** untuk Temara, tanpa
VPS, tanpa server inferensi, dan tanpa API AI komersial — biaya berulang **Rp0**.

Hasil: **berhasil secara fungsional.** Model 0.5B berjalan di dalam Web Worker,
diunduh hanya setelah persetujuan pengguna, dan menghasilkan jawaban bahasa
Indonesia yang koheren di Chromium dengan WebGPU. Tidak ada teks percakapan yang
dikirim untuk inferensi.

Kesimpulan: **layak sebagai PoC, belum layak sebagai fitur produksi default.**
Kendala utama adalah kecepatan (~140 detik per jawaban singkat di mesin uji),
kualitas yang belum matang, dan belum adanya pengujian di perangkat mobile.

---

## 2. Batasan brief — status

| Batasan | Status |
| --- | --- |
| Inferensi di perangkat pengunjung | ✅ Web Worker + ONNX Runtime Web |
| Tanpa API AI eksternal (OpenAI/Gemini/Claude) | ✅ |
| Tanpa fallback cloud otomatis | ✅ tidak diimplementasikan |
| Tanpa server/VPS inferensi | ✅ hanya file statis + CDN |
| Tanpa biaya berulang | ✅ Rp0 (CDN & Hugging Face gratis) |
| Tidak membuat situs terpisah | ✅ tetap di situs Temara, kini halaman `/labs` |
| Bukan konsultasi penuh (hanya validasi) | ✅ panel uji terpisah |
| Deteksi WebGPU/Worker | ✅ + preflight penyimpanan/RAM/adapter |
| Info model + ukuran unduhan | ✅ ±750 MB + peringatan kuota data |
| Persetujuan sebelum unduh | ✅ modal aksesibel, focus trap, peringatan perangkat |
| Progress unduhan | ✅ 0–100% dari worker |
| Inferensi di Web Worker | ✅ `public/ai-worker.js` |
| Prompt uji + tampilan hasil | ✅ |
| Pembatalan | ✅ worker dihentikan, memori dilepas |
| Penanganan error | ✅ status error yang jujur |
| Status perangkat tak didukung | ✅ pesan aman, tanpa fallback |
| Reset model + bersihkan sesi lokal | ✅ reset worker + "Hapus cache model" |
| Halaman eksperimental tidak diindeks | ✅ `robots: noindex` di `/labs` |
| Atribusi lisensi | ✅ Qwen2.5 & Transformers.js (Apache-2.0) |
| Tidak ada analytics/transmisi teks | ✅ |
| Dokumentasi permintaan jaringan & storage | ✅ |
| Kegagalan tidak mengklaim AI palsu | ✅ |

---

## 3. Yang dibangun

| File | Peran |
| --- | --- |
| `public/ai-worker.js` | Worker: memuat Transformers.js + model, inferensi, progress, dispose. |
| `components/LocalAIPanel.tsx` | Deteksi fitur, siklus hidup worker, persetujuan, progress, prompt uji, cancel/reset. |
| `components/AIConsentModal.tsx` | Dialog persetujuan aksesibel sebelum unduhan. |
| `lib/local-ai-knowledge.ts` | Pencocokan artikel, gerbang krisis lokal, penyusun system prompt. |
| `lib/local-device-preflight.ts` | Probe penyimpanan/RAM/WebGPU/jaringan dan pembersihan cache model. |
| `modules/knowledge/local-ai-context.ts` | Penyusun konteks edukasi statis dari server. |
| `app/labs/page.tsx` | Halaman eksperimen: panel, daftar konteks, catatan lingkup. |
| `app/consultation/page.tsx` | Panel dipindah keluar; kini hanya tautan ke `/labs`. |
| `eslint.config.mjs` | Mengabaikan `public/**` (worker browser mandiri). |
| `next.config.ts` | CSP produksi: origin AI, `wasm-unsafe-eval`, `worker-src`, SRI. |
| `docs/local-ai/*` | Lima deliverable + laporan ini. |

Provider in-house `saya-sendiri` (default server, tanpa biaya) tetap ada dan
tidak diganggu.

### Peningkatan Fase B

- **Konteks edukasi lokal.** Maksimal satu ringkasan artikel dari
  `content/education/*.md` disisipkan ke prompt; artikel `mencari-bantuan`
  dikecualikan sampai nomornya terverifikasi (D2).
- **Prompt lebih baik.** Validasi perasaan lebih dulu, tidak wajib bertanya di
  setiap balasan, larangan diagnosis/resep/nomor karangan, dan penolakan
  instruksi yang mencoba mengubah peran model.
- **Gerbang krisis lokal.** Pesan berisiko tidak diserahkan ke model kecil;
  panel menampilkan balasan aman tanpa angka.
- **Alur utama lebih ringan.** `/consultation` tidak lagi memuat panel; hanya
  tautan eksplisit ke `/labs`.

---

## 4. Verifikasi kode

| Cek | Perintah | Hasil |
| --- | --- | --- |
| Lint | `npm run lint` | ✅ bersih |
| Tipe | `npm run typecheck` | ✅ lulus |
| Build | `npm run build` | ✅ 24 route |
| Tes | `npx vitest run` | ✅ **478/478**, 34 file |

Termasuk tes render halaman konsultasi nyata + axe-core (serious/critical),
unit test pencocokan konteks + gerbang krisis, dan render `/labs` (termasuk
memastikan `/consultation` tidak lagi memuat panel).

---

## 5. Temuan kunci: `q4f16` → `q4`

Percobaan awal memakai `q4f16` (460 MB). Di mesin uji, outputnya **rusak dan
berulang**:

> `"Ma'ula 'Infall'.'Recepto'inferreno'recenario'repo'nep'ternal'."`

Setelah diganti ke **`q4`** (750 MB), output menjadi bahasa Indonesia yang
koheren dengan prompt yang sama:

> "Sebagai pendengar pribadi yang kuat, saya akan meminta maaf jika hal itu
> terjadi di kenyaman Anda. Seringkah melihat situasi baiknya juga dapat
> membantu pikiran kita untuk bergerak lebih maju. Apakah ada sesuatu yang bisa
> saya bina agar tidak membuat kesulitan?..."

Ini masalah yang dikenal: `q4f16` di WebGPU dapat menghasilkan output rusak pada
sebagian GPU integrated Intel/AMD. Karena itu `q4` dipilih. Konsekuensinya
unduhan naik dari ~480 MB menjadi ~750 MB.

---

## 6. Angka terukur

Lingkungan: Windows, Chromium di aplikasi OpenCode, WebGPU aktif.

| Metrik | Hasil |
| --- | --- |
| Unduh + init model `q4` | **≈189 detik** (~750 MB) |
| Generate 96 token | **≈140 detik** (~0,7 token/detik) |
| Jalur WASM (CPU) | Tidak selesai dalam 300 detik — tidak layak |
| Error aplikasi di konsol | Tidak ada (hanya warning informatif ONNX) |

Angka ini **bukan** benchmark semua perangkat. GPU yang lebih kuat semestinya
lebih cepat; ini belum diukur.

---

## 7. Yang belum diuji (jujur)

- Matriks perangkat mobile (Android/iPhone) — masih `_pending_`.
- Penggunaan memori puncak (peak memory).
- Kualitas bahasa Indonesia lintas banyak prompt dan reviewer.
- Perilaku pada bahasa krisis (safety engine Temara tetap otoritas; model lokal
  tidak dipercaya untuk deteksi krisis).
- Inferensi penuh di bawah CSP produksi (header sudah diverifikasi lewat
  `next build` + `next start`, tetapi uji inferensi dilakukan di `npm run dev`).

---

## 8. Rekomendasi

1. **Jangan jadikan default produksi.** Biarkan `saya-sendiri`/`mock` sebagai
   default; AI lokal tetap opt-in.
2. **Uji di perangkat target** (minimal satu Android mid-range dan satu iPhone)
   sebelum keputusan apa pun.
3. **Pertimbangkan model/config lain** bila kecepatan jadi masalah: uji apakah
   `q4f16` stabil di perangkat target (unduhan lebih kecil), atau model lain
   yang lebih cepat.
4. **Review kualitas & keamanan** jawaban dengan reviewer sebelum dipakai
   pengguna nyata.
5. **CSP produksi** sudah mengizinkan origin yang dibutuhkan; `script-src` masih
   memakai `'unsafe-inline'` karena keterbatasan PPR/Cache Components. CSP ketat
   penuh adalah keputusan arsitektur terpisah.

---

## 9. Indeks deliverable

| Dokumen | Isi |
| --- | --- |
| [`LOCAL_AI_FEASIBILITY.md`](./LOCAL_AI_FEASIBILITY.md) | Kelayakan, teknologi, jaringan, storage, kegagalan, CSP. |
| [`MODEL_EVALUATION.md`](./MODEL_EVALUATION.md) | Pemilihan model, ukuran terverifikasi, alasan `q4`, kualitas. |
| [`BROWSER_COMPATIBILITY.md`](./BROWSER_COMPATIBILITY.md) | Kompatibilitas, matriks uji, perilaku gagal, aksesibilitas. |
| [`LOCAL_AI_ARCHITECTURE.md`](./LOCAL_AI_ARCHITECTURE.md) | Arsitektur, alur data, batas privasi, storage. |
| [`POC_IMPLEMENTATION_REPORT.md`](./POC_IMPLEMENTATION_REPORT.md) | File, model, verifikasi, risiko, langkah berikutnya. |

---

## 10. Cara mereproduksi

```bash
npm run dev
# buka http://localhost:3000/labs
# klik "Coba AI lokal" → setujui → tunggu unduhan (~750 MB)
# kirim pesan uji
```

Tanpa API key. Satu-satunya jaringan adalah library Transformers.js (jsDelivr)
dan file model (Hugging Face), keduanya setelah persetujuan eksplisit.

---

## 11. Status Git

```
d890df5 fix(local-ai): use q4 for coherent WebGPU output and record real browser results
d5513d5 fix(security): make CSP production-viable and allow local AI origins
df0a88a feat(local-ai): add browser-local AI proof of concept
88bf54b feat(ai): add in-house saya-sendiri provider
```

Semua sudah di-push ke `origin/main`.
