# Review Konten Edukasi

Status: **belum selesai**. Semua artikel masih memakai `lastReviewed: "2024-01-15"`.
Belum ada reviewer klinis yang menandatangani.

Dokumen ini adalah checklist kerja, bukan bukti review. Jangan mengubah
`lastReviewed` atau mengklaim konten "selesai" sebelum ada reviewer manusia yang
mengisi tabel sign-off di bagian akhir.

## 1. Ruang lingkup

`content/education/*.md`:

| Slug | File | Catatan |
| --- | --- | --- |
| `stres` | `content/education/stres.md` | Dipakai sebagai konteks AI lokal |
| `emosi` | `content/education/emosi.md` | Dipakai sebagai konteks AI lokal |
| `tidur` | `content/education/tidur.md` | Dipakai sebagai konteks AI lokal |
| `relasi` | `content/education/relasi.md` | Dipakai sebagai konteks AI lokal |
| `kebiasaan-sehat` | `content/education/kebiasaan-sehat.md` | Dipakai sebagai konteks AI lokal |
| `mencari-bantuan` | `content/education/mencari-bantuan.md` | **Dikecualikan** dari konteks AI sampai D2 selesai; tetap tayang di `/education` |

## 2. Alur review

1. Reviewer membaca artikel penuh, bukan hanya ringkasan.
2. Cocokkan setiap klaim kesehatan dengan sumber yang bisa dibuka.
3. Tandai klaim yang tidak bisa diverifikasi; hapus atau tulis ulang.
4. Perbaiki bahasa yang janggal, typo, dan istilah campur-campur.
5. Tambahkan sumber per artikel (lihat §4).
6. Isi tabel sign-off dan perbarui `lastReviewed` hanya setelah selesai.
7. Jalankan `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## 3. Checklist per artikel

### Akurasi dan sumber
- [ ] Setiap klaim faktual punya sumber yang bisa dibuka.
- [ ] Tidak ada angka, statistik, atau nama organisasi yang belum dicek.
- [ ] Tidak ada nomor telepon yang belum diverifikasi (lihat `CRISIS_VERIFICATION.md`).
- [ ] Tidak ada diagnosis, resep, dosis, atau instruksi medis spesifik.
- [ ] Rujukan ke profesional jelas: kapan mencari bantuan, bukan menggantikan.

### Keselamatan
- [ ] Nada tidak menghakimi dan tidak menjanjikan kesembuhan.
- [ ] Bagian krisis mengarah ke orang tepercaya/layanan darurat setempat tanpa nomor karangan.
- [ ] Tidak menyarankan menghentikan obat atau terapi.
- [ ] Tidak menormalisasi self-harm, kekerasan, atau gangguan makan.

### Bahasa
- [ ] Ejaan dan istilah konsisten (mis. "khawatir", bukan "kuatir").
- [ ] Tidak ada kata asing yang tidak perlu atau salah eja.
- [ ] Kalimat pendek, jelas, dan bisa dibaca awam.
- [ ] Tidak ada karakter rusak/encoding aneh.

### Struktur
- [ ] Judul dan subjudul berurutan (H2/H3) dan deskriptif.
- [ ] Ada ringkasan awal yang bisa dibaca cepat.
- [ ] Ada penutup yang mengarahkan ke langkah aman.
- [ ] Panjang wajar untuk halaman edukasi.

### Metadata
- [ ] `title`, `category`, `lastReviewed` benar.
- [ ] Sumber dicatat (lihat §4).
- [ ] Artikel yang belum direview tidak diberi label "selesai".

## 4. Usulan metadata sumber

Saat ini frontmatter hanya berisi `title`, `category`, dan `lastReviewed`.
Usulan (butuh keputusan sebelum diterapkan):

```yaml
sources:
  - label: "WHO — Mental health"
    url: "https://www.who.int/health-topics/mental-health"
    accessed: "2026-12-12"
reviewedBy: "Nama Reviewer"
reviewedAt: "2026-12-12"
```

Jika disetujui, `schemas/education.schema.ts` dan `lib/education.ts` perlu
diperbarui, lalu tes dapat memblokir artikel tanpa sumber. Jangan menambahkan
field ini setengah jalan.

## 5. Editorial pass (2026-12-12)

Perbaikan **bahasa dan typo** sudah dilakukan pada keenam artikel. Ini bukan
review klinis: `lastReviewed` tetap `2024-01-15`, sumber per klaim belum
ditambahkan, dan tabel sign-off masih kosong.

| File | Contoh yang diperbaiki |
| --- | --- |
| `emosi.md` | "risposta" → "respons"; "Kuatir" → "Khawatir"; pengulangan "menyesal"; penomoran ganda |
| `kebiasaan-sehat.md` | "radikall", "Rutinitidau", "Laku minim"; istilah Inggris campur; penomoran ganda |
| `stres.md` | "irritasi", "Tidur tersulit", "tensi otot", "Terprosed" |
| `tidur.md` | "kurung mata", "tappera", "Komfort", "Jam Pulang"; penomoran ganda |
| `mencari-bantuan.md` | "desafi", "profesional terlama", "reviews", "privasi policy"; penomoran langkah ganda |
| `relasi.md` | "Prasangka Dasar" → "Prinsip Dasar"; "Sorga Nieu", "yamin", "janjan"; penomoran ganda |

Yang **belum** diselesaikan dan tetap membutuhkan reviewer manusia:

- sumber yang bisa dibuka untuk setiap klaim;
- verifikasi nama organisasi di `mencari-bantuan.md`;
- pengecekan angka/statistik dan istilah klinis;
- pembaruan `lastReviewed` setelah review selesai.

## 6. Sign-off

Reviewer mengisi tabel ini. Kosong berarti belum direview.

| Artikel | Reviewer | Tanggal | Sumber utama | Catatan |
| --- | --- | --- | --- | --- |
| `stres` |  |  |  |  |
| `emosi` |  |  |  |  |
| `tidur` |  |  |  |  |
| `relasi` |  |  |  |  |
| `kebiasaan-sehat` |  |  |  |  |
| `mencari-bantuan` |  |  |  |  |

## 7. Definisi selesai (D9)

Sebuah artikel baru boleh dianggap selesai jika:

1. reviewer manusia sudah mengisi sign-off;
2. setiap klaim penting punya sumber;
3. tidak ada nomor atau klaim yang belum terverifikasi;
4. `lastReviewed` diperbarui;
5. seluruh pemeriksaan otomatis lulus.
