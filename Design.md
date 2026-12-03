# Design System
# Temara

Version: 1.0

## 1. Design Direction

Design concept:

**Warm, Calm, Human-Centered Minimalism**

Tujuan:
- Mengurangi kesan mengintimidasi.
- Membuat pengguna merasa nyaman.
- Memprioritaskan keterbacaan.
- Menghindari tampilan rumah sakit.
- Menghindari visual yang terlalu ramai.

## 2. Brand Personality

| Character | Implementation |
|---|---|
| Warm | Warna lembut dan bahasa ramah |
| Safe | Struktur jelas dan konsisten |
| Empathetic | Microcopy tidak menghakimi |
| Trustworthy | Informasi transparan |
| Simple | Navigasi minimal |

## 3. Color Tokens

Sumber kebenaran visual adalah landing page yang sudah diimplementasikan
(`app/globals.css`, `docs/reference/temara.html`). Token di bawah adalah nilai
yang benar-benar dipakai; jangan menambahkan palet kedua.

```css
:root {
  --bg: #f7fafc;
  --surface: #ffffff;
  --primary: #256b68;
  --primary-h: #1f5755;
  --on-primary: #ffffff;
  --text: #172b2a;
  --muted: #5b6d6b;
  --border: #dce7e5;
  --soft: #e6f3f0;
  --warn: #8a5a16;
  --danger: #a83232;
}

@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0e1a19;
    --surface: #152524;
    --primary: #7ccbc5;
    --primary-h: #9adad4;
    --on-primary: #0b1f1e;
    --text: #e6f0ee;
    --muted: #9db3b0;
    --border: #274240;
    --soft: #1a302e;
    --warn: #e3b56b;
    --danger: #f08a8a;
  }
}
```

Warna harus diuji untuk kontras WCAG, khususnya teks kecil dan elemen
interaktif. `--muted` sedikit lebih gelap dari referensi agar teks tetap lolos
AA pada permukaan `--soft`.

## 4. Typography

Font yang dipakai:
- Heading/display: Bricolage Grotesque.
- Body: Figtree.

Keduanya dimuat melalui `next/font` saat build dan disajikan dari origin sendiri;
browser tidak menghubungi Google Fonts saat runtime.

Typography scale:

```css
:root {
  --font-xs: 0.75rem;
  --font-sm: 0.875rem;
  --font-base: 1rem;
  --font-lg: 1.125rem;
  --font-xl: 1.25rem;
  --font-2xl: 1.5rem;
  --font-3xl: 1.875rem;
}
```

## 5. Spacing

Gunakan skala konsisten:

```css
:root {
  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 0.75rem;
  --space-4: 1rem;
  --space-5: 1.25rem;
  --space-6: 1.5rem;
  --space-8: 2rem;
  --space-10: 2.5rem;
  --space-12: 3rem;
}
```

## 6. Components

### Button
Variants:
- Primary.
- Secondary.
- Ghost.
- Destructive.

States:
- Default.
- Hover.
- Focus.
- Active.
- Disabled.
- Loading.

### Chat Bubble

Assistant:
- Surface putih.
- Border lembut.
- Sudut membulat.

User:
- Primary soft.
- Teks kontras.

### Message Composer

Memiliki:
- Textarea.
- Send button.
- Disabled state.
- Loading state.
- Character limit indicator bila diperlukan.

### Consultation Stage

Menunjukkan tahap konsultasi secara lembut.

Jangan membuat pengguna merasa wajib menyelesaikan semua tahap.

### Action Plan Card

Menampilkan:
- Ringkasan.
- Kemungkinan faktor.
- Kekuatan.
- Daftar tindakan.
- Self-care.
- Pertanyaan refleksi.
- Disclaimer.

### Safety Notice

Gunakan visual yang jelas tetapi tidak menakutkan.

## 7. Page Structure

### Landing Page
- Brand introduction.
- Tagline.
- Penjelasan singkat.
- CTA mulai konsultasi.
- Penjelasan privasi.
- Disclaimer.
- Akses edukasi.

### Consultation Page
- Header Temara.
- Session indicator.
- Chat history selama sesi.
- Message composer.
- Consultation stage.
- Safety notice bila diperlukan.

### Action Plan Page
- Judul.
- Ringkasan.
- Daftar tindakan.
- Self-care.
- Disclaimer.
- Copy.
- Download.
- Edit.

### Education Page
- Daftar artikel.
- Kategori konten yang telah disetujui.
- Detail artikel.
- Referensi sumber.

## 8. Responsive Design

Mobile:
- Single-column.
- Message composer mudah dijangkau.
- Tombol memiliki touch target memadai.
- Tidak ada horizontal overflow.

Tablet:
- Konten tetap terpusat.
- Lebar chat dibatasi.

Desktop:
- Chat memiliki maximum width.
- Area edukasi dapat menggunakan layout yang lebih lebar.

## 9. Accessibility

- Semantic HTML.
- Label input.
- Keyboard navigation.
- Focus indicator.
- Alt text.
- Kontras memadai.
- Status pesan dapat dibaca screen reader.
- Jangan menggunakan warna sebagai satu-satunya indikator status.

## 10. Motion

Gunakan animasi sederhana:
- Fade-in.
- Subtle slide.
- Typing indicator.
- Button feedback.

Hormati `prefers-reduced-motion`.

Contoh:

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

## 11. Design Principles

Jangan:
- Menggunakan warna terlalu mencolok.
- Menggunakan animasi berlebihan.
- Menggunakan bahasa yang menghakimi.
- Menampilkan indikator diagnosis.
- Menampilkan skor kesehatan mental yang belum tervalidasi.
- Membuat UI menyerupai rekam medis.
- Mengarang fitur yang belum disetujui.
