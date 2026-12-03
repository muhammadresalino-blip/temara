# Business Flow Specification
# Temara

## 1. Main User Journey

```text
Landing Page
    |
    v
Start Consultation
    |
    v
Create Anonymous Session
    |
    v
Opening
    |
    v
Understanding
    |
    v
Safety Assessment
    |
    +--------------------------+
    |                          |
    v                          v
Normal                     Crisis Indication
    |                          |
    v                          v
Exploration                Crisis Flow
    |                          |
    v                          v
Reflection                 Human Support
    |
    v
Recommendation
    |
    v
Action Plan (Optional)
    |
    v
Review / Edit / Copy
    |
    v
Closing
    |
    v
End Session
```

## 2. Stage Definitions

### Stage 1: Opening

Tujuan:
- Menyambut pengguna.
- Menjelaskan fungsi Temara.
- Membuat pengguna nyaman untuk mulai bercerita.

Contoh:
"Selamat datang di Temara. Kamu bisa mulai dengan menceritakan apa yang sedang kamu rasakan. Tidak perlu menyusun ceritamu dengan sempurna."

### Stage 2: Understanding

Tujuan:
- Memahami masalah utama.
- Mengetahui kebutuhan pengguna.
- Menghindari asumsi.

Contoh pertanyaan:
"Apa hal yang paling mengganggu pikiranmu akhir-akhir ini?"

### Stage 3: Exploration

Tujuan:
- Menggali konteks.
- Memahami pemicu.
- Mengenali emosi.
- Memahami dampak pada aktivitas.

Aturan:
- Satu pertanyaan utama dalam satu waktu.
- Jangan mengulang pertanyaan.
- Jangan memaksa pengguna menjawab.

### Stage 4: Reflection

Tujuan:
- Merangkum cerita.
- Memastikan pemahaman.
- Memberi kesempatan pengguna mengoreksi.

Contoh:
"Kalau saya memahami ceritamu dengan benar, situasi ini membuatmu merasa tertekan karena beberapa hal terjadi bersamaan. Apakah pemahaman saya sudah tepat?"

### Stage 5: Recommendation

Tujuan:
- Menawarkan langkah awal.
- Memberikan saran praktis.
- Menghindari rekomendasi berlebihan.

Sebelum memberikan saran, pertimbangkan apakah pengguna memang menginginkan saran.

### Stage 6: Action Plan

Tujuan:
Membantu pengguna mengubah pembahasan menjadi langkah yang realistis.

Isi:
1. Ringkasan.
2. Kemungkinan faktor.
3. Kekuatan dan dukungan.
4. Maksimal tiga tindakan awal.
5. Self-care.
6. Pertanyaan refleksi.
7. Bantuan profesional bila relevan.
8. Disclaimer.

### Stage 7: Closing

Tujuan:
- Mengakhiri konsultasi dengan baik.
- Memberikan ringkasan.
- Menjelaskan bahwa sesi dapat berakhir.

Jangan membuat pengguna merasa wajib menyelesaikan semua tahapan.

## 3. Adaptive Flow Rules

- Tahap konsultasi bukan urutan kaku.
- Pengguna dapat berpindah topik.
- Pengguna dapat meminta langsung saran.
- Pengguna dapat menolak Action Plan.
- Pengguna dapat meminta penjelasan ulang.
- AI harus menyesuaikan respons berdasarkan konteks.

## 4. Crisis Flow

Crisis flow memiliki prioritas lebih tinggi daripada tahapan normal.

```text
User Message
    |
    v
Safety Assessment
    |
    v
Risk Indication
    |
    v
Clarify Immediate Danger if Needed
    |
    v
Supportive Crisis Response
    |
    v
Encourage Human Support
    |
    v
Local Emergency Support if Immediate Danger
```

Jangan:
- Menghasilkan instruksi menyakiti diri.
- Menghakimi.
- Meremehkan.
- Memberi janji bahwa semuanya pasti baik.
- Melanjutkan rekomendasi biasa seolah tidak ada risiko.

## 5. Action Plan Flow

```text
Consultation Context
    |
    v
Safety Check
    |
    v
Is Normal Flow Appropriate?
    |
    +---- No ----> Do Not Generate Ordinary Plan
    |
    v
Build Neutral Summary
    |
    v
Generate Possible Factors
    |
    v
Generate Strengths
    |
    v
Generate Maximum 3 Actions
    |
    v
Validate Output
    |
    v
Display to User
    |
    v
Review / Edit / Copy / Download
```

## 6. Session Lifecycle

1. User starts consultation.
2. Backend creates anonymous session.
3. Session receives 30-minute idle TTL.
4. Every valid interaction refreshes idle TTL.
5. Absolute expiry remains limited to 2 hours from creation.
6. Expired session is rejected.
7. Temporary data is removed.

## 7. Error Flow

Jika AI gagal:
- Jangan menghapus halaman edukasi.
- Tampilkan pesan kegagalan yang ramah.
- Hindari mengirim ulang pesan otomatis tanpa kontrol.
- Berikan kesempatan pengguna mencoba lagi.
- Jangan kehilangan konteks jika sesi masih aktif dan penyimpanan tersedia.

## 8. User Consent and Transparency

Sebelum konsultasi, jelaskan:
- Temara menggunakan AI.
- Pengguna tidak perlu membuat akun.
- Percakapan diproses untuk memberikan respons.
- Sesi memiliki batas waktu.
- Data yang dikirim ke provider AI tunduk pada kebijakan provider tersebut.
- Temara bukan layanan profesional atau darurat.
