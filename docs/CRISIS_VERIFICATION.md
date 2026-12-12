# Verifikasi Resource Krisis

Status ledger: **`UNVERIFIED_EMPTY`** — `content/crisis-resources.json` berisi
`resources: []`. Tidak ada nomor yang ditampilkan ke pengguna.

Dokumen ini menjelaskan cara mengisi ledger tanpa mengarang. Jangan menambahkan
nomor dari ingatan, mesin pencari, media sosial, blog, atau output model.
Nomor yang salah lebih berbahaya daripada tidak ada nomor.

## 1. Aturan dasar

1. Hanya tambahkan resource setelah ada **konfirmasi tertulis** dari penyedia.
2. Jangan pernah menyimpulkan nomor dari nama organisasi.
3. Jangan menampilkan nomor sementara di UI, dokumentasi publik, atau balasan AI.
4. Jika tidak bisa diverifikasi ulang, hapus. Ledger kosong adalah kondisi aman.
5. Verifikasi ulang minimal setiap 6 bulan dan segera setelah ada laporan
   gangguan/perubahan.
6. Nomor darurat resmi suatu wilayah harus berasal dari sumber pemerintah/resmi
   wilayah tersebut, bukan dari daftar pihak ketiga.

## 2. Bukti yang diterima

| Bukti | Contoh | Bisa dipakai? |
| --- | --- | --- |
| Halaman resmi penyedia | Halaman kontak resmi dengan nomor, wilayah, jam | ✅ |
| Email/surat resmi | Konfirmasi dari staf dengan nama dan jabatan | ✅ |
| Catatan panggilan | Tanggal, jam, nama staf, nomor yang dihubungi | ✅ |
| Snippet mesin pencari | Kotak jawaban, cuplikan tanpa konteks | ❌ |
| Blog/forum/media sosial | Postingan tanpa verifikasi | ❌ |
| Output model AI | Termasuk model Temara sendiri | ❌ |
| Ingatan/tebakan | "Sepertinya nomornya …" | ❌ |

## 3. Worksheet verifikasi

Salin tabel ini ke tiket/internal doc untuk setiap resource. Semua kolom wajib
sebelum masuk ke JSON.

| Field | Isi |
| --- | --- |
| Nama publik layanan |  |
| Organisasi penyedia |  |
| Nomor telepon persis |  |
| Wilayah cakupan |  |
| Jam operasional |  |
| Biaya |  |
| Bahasa layanan |  |
| Cara verifikasi | telepon / email / halaman resmi |
| Nama verifikator |  |
| Jabatan verifikator |  |
| Tanggal verifikasi | YYYY-MM-DD |
| Sumber/URL bukti |  |
| Tanggal verifikasi ulang berikutnya | YYYY-MM-DD |
| Catatan |  |

## 4. Format ledger

`modules/safety/service.ts` hanya memuat entri yang memenuhi **semua** syarat:

```json
{
  "status": "VERIFIED",
  "name": "Nama layanan",
  "phone": "+62 ...",
  "region": "Wilayah",
  "verificationDate": "YYYY-MM-DD",
  "source": "URL atau deskripsi bukti",
  "notes": "Opsional"
}
```

Entri tanpa `status: "VERIFIED"`, nama, nomor, wilayah, tanggal, atau sumber akan
diabaikan. Nomor placeholder (mis. `0812-3456-7890`, `555`, urutan angka) juga
ditolak otomatis.

Setelah menambah resource:

1. Perbarui `verifiedAt` di `content/crisis-resources.json`.
2. Jalankan `npx vitest run tests/safety/crisis.test.ts`.
3. Pastikan tes "ledger kosong" diperbarui hanya jika resource memang sudah
   terverifikasi.
4. Periksa UI krisis di `/consultation` dengan sesi uji: nomor harus muncul
   hanya dari ledger, bukan dari teks statis.

## 5. Perilaku saat ledger kosong

Saat ini UI dan balasan krisis hanya menampilkan arahan aman:

- hubungi orang tepercaya yang bisa hadir langsung;
- hubungi layanan darurat setempat;
- jangan menghadapi krisis sendirian;
- Temara tidak dapat memantau atau menghubungi bantuan atas nama pengguna.

Tidak ada nomor, tautan telepon, atau nama organisasi yang dikarang.

## 6. Sign-off

| Resource | Verifikator | Tanggal | Bukti | Verifikasi ulang |
| --- | --- | --- | --- | --- |
|  |  |  |  |  |

## 7. Definisi selesai (D2)

D2 dianggap selesai jika:

1. minimal satu resource untuk wilayah target sudah diverifikasi tertulis;
2. worksheet terisi lengkap;
3. ledger memakai `status: "VERIFIED"` dan lolos `parseCrisisResourceLedger`;
4. UI menampilkan resource tersebut dan fallback tetap aman;
5. jadwal verifikasi ulang sudah dicatat.
