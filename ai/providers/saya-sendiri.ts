import {
  AIProvider,
  type AIRequest,
  type AIResponse,
} from "../contracts";

/**
 * Provider dalam negeri: deterministik, tidak butuh API key, jaringan,
 * hanya logika if/else berdasarkan pesan terakhir.
 *
 * Disediakan sebagai opsi berdiri sendiri saat provider luar belum
 * bisa diaktifkan (misalnya masih menunggu review DPA/retensi).
 * Mock tetap bisa dipakai sebagai fallback: AI_PROVIDER=mock.
 *
 * Catatan: output ini bersifat edukatif/pendamping, BUKAN diagnosis atau
 * resep medis. Jangan pernah digunakan untuk klaim klinis.
 *
 * Fitur tambahan sederhana:
 * - Memahami konteks topik terakhir (via lastTopic, berlaku satu generateResponse).
 * - Deteksi krisis kasar (hanya injeksi pemantauan, bukan pengganti
 *   `assessSafety` formal).
 */
export class SayaSendiriProvider implements AIProvider {
  readonly name = "saya-sendiri";

  // Satu sederhana "memory" terkait topik terakhir dalam satu sesi.
  // Nilainya hanya berlaku selama satu generateResponse call.
  private lastTopic: string = "";

  async generateResponse(request: AIRequest): Promise<AIResponse> {
    const messages = request.messages ?? [];
    const last =
      messages[messages.length - 1]?.content?.toLowerCase() ?? "";

    // Simpan topik terakhir (kalimat user terbaru) untuk balasan berikutnya.
    this.lastTopic = last;

    // --------------------------------------------------------
    // 1. Sambutan & sambutan kembali
    // --------------------------------------------------------
    if (
      last.includes("halo") ||
      last.includes("hai") ||
      last.includes("selamat pagi") ||
      last.includes("selamat siang") ||
      last.includes("selamat sore") ||
      last.includes("selamat malam")
    ) {
      return {
        content:
          "Halo! Selamat datang di Temara. Saya siap mendengarkan apa yang sedang Anda rasakan. Kamu bisa mulai dengan menceritakan sedikit tentang perasaanmu sekarang.",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 2. Karya/pekerjaan
    // --------------------------------------------------------
    if (
      last.includes("kerja") ||
      last.includes("pekerjaan") ||
      last.includes("buruk kerja") ||
      last.includes("bos") ||
      last.includes("cuti") ||
      last.includes("promosi")
    ) {
      return {
        content:
          "Banyak orang merasa tekanan di tempat kerja. Coba pecah tugas besar menjadi langkah-langkah kecil yang bisa dikerjakan satu per satu. Apa yang paling mengejutkanmu di tempat kerja akhir-akhir ini?",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 3. Keluarga & hubungan
    // --------------------------------------------------------
    if (
      last.includes("keluarga") ||
      last.includes("suami") ||
      last.includes("istri") ||
      last.includes("anak") ||
      last.includes("orang tua") ||
      last.includes("percakapan dengan")
    ) {
      return {
        content:
          "Hubungan keluarga bisa menjadi sumber dukungan besar, tetapi juga menjadi stres. Coba ceritakan momenkah keluarga yang membuatmu merasa didukung, atau yang menjadi cabang pandangan?",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 3b. Kesehatan fisik & self-care
    // --------------------------------------------------------
    if (
      last.includes("olahraga") ||
      last.includes("makan") ||
      last.includes("minum") ||
      last.includes("mandi") ||
      last.includes("energy") ||
      last.includes("tidur")
    ) {
      return {
        content:
          "Perawatan diri seperti tidur cukup, makanan seimbang, dan gerakan ringan bisa membantu mood sehari-hari. Apakah ada hal kecil yang kamu lakukan untuk merasa lebih sehat?",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 3c. Kemacetan/liwaking
    // --------------------------------------------------------
    if (
      last.includes("macet") ||
      last.includes("liwat") ||
      last.includes("liwati") ||
      last.includes("macet jalan")
    ) {
      return {
        content:
          "Macet memang membosankan. Coba dengar podcast atau musik yang kamu sukai saat antrian, atau manfaatkan waktu tersebut untuk mendengarkan nada dalam diri. Apa yang kamu dengar sekarang?",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 4. Cemas umum / anxiety
    // --------------------------------------------------------
    if (
      last.includes("cemas") ||
      last.includes("khawatir") ||
      last.includes("ga papa") ||
      last.includes("resah")
    ) {
      return {
        content:
          "Perasaan cemas itu valid dan banyak orang mengalaminya. Coba teknik grounding: sebutkan 5 hal yang bisa Anda lihat, 4 yang bisa disentuh, 3 yang bisa didengar. Bagaimana perasaanmu setelah coba?",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 5. Sedih / depressif
    // --------------------------------------------------------
    if (
      last.includes("sedih") ||
      last.includes("cuma sedih") ||
      last.includes("kehilangan harapan") ||
      last.includes("tidur") ||
      last.includes("belum bisa bangun")
    ) {
      return {
        content:
          "Saya mengerti perasaan sedih bisa sangat menyenangkan. Coba ceritakan lebih lanjut apa yang membuatmu merasa Begitu, atau apa saja yang biasanya membantumu bangun mood saat itu.",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 6. Tujuan & impian
    // --------------------------------------------------------
    if (
      last.includes("impian") ||
      last.includes("mimpi") ||
      last.includes("target") ||
      last.includes("ingin jadi") ||
      last.includes("tujuan")
    ) {
      return {
        content:
          "Ada impian atau tujuan selalu ada di depan mata bisa menjadi bahan semangat. Coba pecah tujuan besar menjadi beberapa langkah mini yang bisa dilakukan hari ini. Salah satu langkah apa yang bisa kamu ambil sekarang?",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 7. Cinta & pertemuan romantis
    // --------------------------------------------------------
    if (
      last.includes("cinta") ||
      last.includes("kasih") ||
      last.includes("Pacar") ||
      last.includes("teman") ||
      last.includes("date") ||
      last.includes("romantis")
    ) {
      return {
        content:
          "Hubungan romantis bisa menyenangkan tetapi juga menghadirkan banyak pertanyaan. Coba ceritakan momen awal kamu kenal orang terdekatmu, atau apa yang kamu butuhkan dalam sebuah hubungan.",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 8. Studi & pendidikan
    // --------------------------------------------------------
    if (
      last.includes("studi") ||
      last.includes("kampus") ||
      last.includes("kuliah") ||
      last.includes("ujian") ||
      last.includes("graduasi") ||
      last.includes("belajar")
    ) {
      return {
        content:
          "Sistem pendidikan seringkali menimbulkan tekanan. Coba pecah materi pelajaran menjadi sesi yang lebih kecil, dan jangan lupa istirahat seperlunya. Apa pelajaran favoritmu atau yang kamu pelajari sekarang?",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 9. Keuangan/ uang
    // --------------------------------------------------------
    if (
      last.includes("uang") ||
      last.includes("piutang") ||
      last.includes("hutang") ||
      last.includes("tabungan") ||
      last.includes("gaji") ||
      last.includes("bonus")
    ) {
      return {
        content:
          "Perasaan terkait uang bisa sangat menyenangkan, dan juga menjadi sumber stres. Coba catat keuangan bulanan hanya 3 poin utama: pemasukan, pengeluaran, dan tabungan. Apa yang kamu catat hari ini?",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 10. Tekanan sosial/peer pressure
    // --------------------------------------------------------
    if (
      last.includes("tekanan sosial") ||
      last.includes("what kan") ||
      last.includes("suka") ||
      last.includes("suka sama") ||
      last.includes("ikut kelompok")
    ) {
      return {
        content:
          "Tekanan dari teman atau lingkungan kelahiran sangat umum. Ingatlah bahwa setiap orang memiliki tempo sendiri. Boleh ceritakan momenkah kamu merasa tekanan, atau apa yang membantumu merasa lebih percaya diri?",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 14. Minat & hobik
    // --------------------------------------------------------
    if (
      last.includes("musik") ||
      last.includes("baca") ||
      last.includes("film") ||
      last.includes("olahraga") ||
      last.includes("masak") ||
      last.includes("tepi")
    ) {
      return {
        content:
          "Minat kamu menarik! Musik, baca buku, atau film bisa jadi cara bagus untuk relaksasi. Apa hobimu favorit yang sering kamu lakukan?",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 15. Masalah umum & bantuan
    // --------------------------------------------------------
    if (
      last.includes("masalah") ||
      last.includes("masa sulit") ||
      last.includes("susah") ||
      last.includes("kaget") ||
      last.includes("terjebak")
    ) {
      return {
        content:
          "Setiap orang hadapi masa sulit sewaktu-waktu. Boleh ceritakan momenkah kamu merasa kesulitan, atau apa yang membantumu mendapat kaki kembali?",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 16. Teknologi & media sosial
    // --------------------------------------------------------
    if (
      last.includes("telepon") ||
      last.includes("media sosial") ||
      last.includes("instagram") ||
      last.includes("youtube") ||
      last.includes("game") ||
      last.includes("game online")
    ) {
      return {
        content:
          "Teknologi dan media sosial bisa menyambung kita, tetapi juga menjadi sumber stres. Coba tetapkan waktu layar per hari, dan kurangi scrolling yang tak akhirsiah. Apa aplikasi favoritmu?",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 11. Deteksi krisis kasar (bukan pengganti assessSafety)
    // --------------------------------------------------------
    const crisisKeywords = [
      "bunuh diri",
      "bunuh diri aja",
      "mau mati",
      "mau bunuh diri",
      "mati saja",
      "lebih baik mati",
    ];
    const isCrisis =
      crisisKeywords.some((kw) => last.includes(kw));
    if (isCrisis) {
      return {
        content:
          "Aku turut prihatin kamu sedang menghadapi ini. Kamu tidak sendirian. Sangat penting untuk menghubungi orang yang bisa membantu atau layanan darurat setempat. Saya tidak dapat memantau kondisi kamu atau menghubungi bantuan atas nama kamu.",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 12. Kalimat pendek / tidak jelas
    // --------------------------------------------------------
    if (
      last.trim().length < 3 ||
      /^\W+$/.test(last) ||
      last.includes("@") ||
      last.includes("#")
    ) {
      return {
        content:
          "Maaf, saya kesulitan mengerti maksudmu dengan kalimat yang sangat pendek atau karakter khusus. Boleh kirimkan pesan sedikit lebih panjang, atau ceritakan perasaanmu dengan kalimat apa pun?",
        finishReason: "stop",
      };
    }

    // --------------------------------------------------------
    // 13. Default: sambutan netral
    // --------------------------------------------------------
    // Tambahkan kalimat referensi topik terakhir (jika ada)
    const referensi = this.lastTopic.length > 0 ? ` Masih ingat kamu tadi bercerita tentang ${this.lastTopic}. ` : "";
    return {
      content:
        "Terima kasih sudah berbagi. Saya mendengarkan, dan perasaan Anda itu berarti. Boleh ceritakan lebih lanjut apa yang sedang Anda hadapi?" + referensi,
      finishReason: "stop",
    };
  }

  async healthCheck(): Promise<boolean> {
    return true;
  }
}