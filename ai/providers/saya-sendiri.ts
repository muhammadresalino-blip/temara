import { buildKnowledgePointer } from "@/lib/knowledge";
import {
  type AIProvider,
  type AIRequest,
  type AIResponse,
} from "../contracts";

/**
 * Provider in-house: deterministik, tanpa jaringan, tanpa API key.
 *
 * Balasan disusun dari aturan tetap berdasarkan pesan terakhir. Ini **bukan**
 * model bahasa generatif dan tidak boleh diklaim sebagai AI generatif di UI.
 *
 * Keselamatan:
 * - Deteksi krisis di sini hanya lapisan pertahanan tambahan. Otoritas tetap
 *   `assessSafety()` di server, yang berjalan sebelum provider dipanggil.
 * - Output bersifat edukatif/pendamping, bukan diagnosis atau resep.
 * - Tidak ada state lintas-request. Instance provider di-cache per proses,
 *   jadi menyimpan pesan pengguna di field kelas akan membocorkannya ke sesi
 *   lain. Semua balasan dihitung murni dari request saat ini.
 */

const CRISIS_PATTERNS: RegExp[] = [
  /bunuh diri/,
  /mau mati/,
  /ingin mati/,
  /pengen mati/,
  /pengin mati/,
  /mati saja/,
  /lebih baik mati/,
  /mengakhiri hidup/,
  /akhiri hidup/,
  /capek hidup/,
];

const CRISIS_REPLY =
  "Aku turut prihatin kamu sedang menghadapi ini. Kamu tidak sendirian. " +
  "Kalau kamu merasa berada dalam bahaya, segera hubungi orang tepercaya yang " +
  "bisa hadir langsung atau layanan darurat setempat. Aku tidak dapat memantau " +
  "kondisimu atau menghubungi bantuan atas namamu.";

interface TopicRule {
  /** Label topik (metadata untuk memelihara aturan, tidak ditampilkan). */
  topic: string;
  patterns: RegExp[];
  reply: string;
}

const TOPIC_RULES: TopicRule[] = [
  {
    topic: "sapaan",
    patterns: [
      /^(halo|hai|hi|hey|selamat pagi|selamat siang|selamat sore|selamat malam)\b/,
    ],
    reply:
      "Halo, selamat datang di Temara. Aku siap mendengarkan. Kamu bisa mulai " +
      "dengan menceritakan apa yang sedang kamu rasakan, tanpa perlu " +
      "menyusunnya dengan sempurna.",
  },
  {
    topic: "pekerjaan",
    patterns: [
      /kerja/,
      /kantor/,
      /atasan/,
      /\bbos\b/,
      /lembur/,
      /karier/,
      /cuti/,
      /promosi/,
    ],
    reply:
      "Tekanan di tempat kerja bisa terasa berat, terutama kalau tuntutannya " +
      "datang bersamaan. Coba pecah tugas besar menjadi langkah kecil yang " +
      "bisa diselesaikan hari ini. Bagian mana yang paling menguras tenagamu " +
      "akhir-akhir ini?",
  },
  {
    topic: "keluarga",
    patterns: [
      /keluarga/,
      /orang tua/,
      /\bibu\b/,
      /\bayah\b/,
      /\banak\b/,
      /saudara/,
      /suami/,
      /istri/,
    ],
    reply:
      "Keluarga bisa menjadi sumber dukungan, tetapi juga sumber tekanan. " +
      "Tidak apa-apa kalau perasaanmu campur aduk soal ini. Apa yang paling " +
      "ingin kamu pahami dari situasinya?",
  },
  {
    topic: "tidur dan perawatan diri",
    patterns: [
      /tidur/,
      /insomnia/,
      /begadang/,
      /olahraga/,
      /makan/,
      /minum/,
      /mandi/,
      /\benergi\b/,
    ],
    reply:
      "Tidur, makan, dan gerak ringan memang berpengaruh besar pada mood. " +
      "Kalau boleh tahu, bagaimana pola tidurmu akhir-akhir ini?",
  },
  {
    topic: "kecemasan",
    patterns: [/cemas/, /khawatir/, /resah/, /gelisah/, /panik/],
    reply:
      "Perasaan cemas itu valid dan banyak orang mengalaminya. Kalau kamu mau, " +
      "coba teknik grounding: sebutkan 5 hal yang bisa kamu lihat, 4 yang bisa " +
      "disentuh, dan 3 yang bisa didengar. Bagaimana rasanya setelah mencoba?",
  },
  {
    topic: "kesedihan",
    patterns: [/sedih/, /murung/, /kehilangan harapan/, /putus asa/, /hampa/],
    reply:
      "Aku turut prihatin kamu merasa sedih. Perasaan itu berat, dan kamu tidak " +
      "harus menghadapinya sendirian. Kalau kamu berkenan, ceritakan apa yang " +
      "paling membuatmu sedih belakangan ini.",
  },
  {
    topic: "tujuan dan impian",
    patterns: [/impian/, /mimpi/, /target/, /ingin jadi/, /tujuan/, /cita-cita/],
    reply:
      "Punya tujuan bisa memberi arah, tetapi tujuan besar sering terasa " +
      "menakutkan. Coba pecah menjadi satu langkah kecil yang bisa kamu ambil " +
      "hari ini. Langkah apa yang paling mungkin sekarang?",
  },
  {
    topic: "hubungan",
    patterns: [
      /pacar/,
      /pasangan/,
      /pernikahan/,
      /putus/,
      /romantis/,
      /\bdate\b/,
      /cinta/,
    ],
    reply:
      "Hubungan dekat bisa menghadirkan kebahagiaan sekaligus kebingungan. " +
      "Tidak ada jawaban yang berlaku untuk semua orang. Apa yang sebenarnya " +
      "kamu butuhkan dari hubungan ini?",
  },
  {
    topic: "studi",
    patterns: [
      /studi/,
      /kampus/,
      /kuliah/,
      /ujian/,
      /sekolah/,
      /belajar/,
      /skripsi/,
      /tugas/,
    ],
    reply:
      "Tekanan studi sering terasa menumpuk, apalagi saat ujian atau tenggat. " +
      "Coba bagi materi menjadi sesi pendek dan beri jeda untuk istirahat. " +
      "Bagian mana yang paling sulit kamu mulai?",
  },
  {
    topic: "keuangan",
    patterns: [/uang/, /piutang/, /hutang/, /tabungan/, /gaji/, /bonus/, /biaya/],
    reply:
      "Soal uang bisa menjadi sumber stres yang nyata. Coba catat tiga hal " +
      "saja: pemasukan, pengeluaran, dan yang ingin kamu sisihkan. Apa yang " +
      "paling mengganggu pikiranmu soal ini?",
  },
  {
    topic: "tekanan sosial",
    patterns: [/tekanan sosial/, /peer pressure/, /ikut kelompok/, /dijauhi/],
    reply:
      "Tekanan dari lingkungan bisa membuat kita merasa harus selalu mengikuti. " +
      "Ingat bahwa setiap orang punya tempo sendiri. Dalam situasi apa kamu " +
      "paling merasakan tekanan itu?",
  },
  {
    topic: "minat dan hobi",
    patterns: [/musik/, /baca/, /film/, /masak/, /hobi/, /melukis/, /berkebun/],
    reply:
      "Minat dan hobi bisa menjadi ruang aman untuk mengisi ulang tenaga. " +
      "Senang kamu punya hal yang bisa dinikmati. Apa yang paling sering kamu " +
      "lakukan untuk bersantai?",
  },
  {
    topic: "teknologi dan media sosial",
    patterns: [
      /media sosial/,
      /instagram/,
      /tiktok/,
      /youtube/,
      /\bgame\b/,
      /scrolling/,
    ],
    reply:
      "Media sosial dan layar bisa menyambungkan, tetapi juga menguras. Coba " +
      "tetapkan batas waktu layar dan beri jeda dari scrolling. Apa yang " +
      "biasanya membuatmu merasa lebih tenang setelah memakainya?",
  },
  {
    topic: "masa sulit",
    patterns: [/masalah/, /masa sulit/, /susah/, /terjebak/, /kewalahan/, /stres/],
    reply:
      "Masa sulit memang bisa datang tanpa aba-aba. Kamu tidak harus " +
      "menyelesaikannya sekaligus. Apa satu hal kecil yang paling terasa " +
      "membebani hari ini?",
  },
];

const SHORT_REPLY =
  "Maaf, aku belum menangkap maksudmu. Boleh ceritakan dengan kalimat yang " +
  "sedikit lebih panjang? Tidak perlu rapi—apa pun yang sedang kamu rasakan.";

const DEFAULT_REPLY =
  "Terima kasih sudah berbagi. Aku mendengarkan, dan perasaanmu berarti. " +
  "Boleh ceritakan lebih lanjut apa yang sedang kamu hadapi?";

function reply(content: string): AIResponse {
  return { content, finishReason: "stop" };
}

/**
 * Menyisipkan pointer sebelum kalimat pertanyaan terakhir.
 *
 * `enforceSingleQuestion` di server memotong balasan tepat setelah tanda tanya
 * pertama, jadi teks yang ditaruh setelah pertanyaan akan hilang.
 */
function insertPointer(text: string, pointer: string): string {
  if (!pointer) return text;

  const question = text.lastIndexOf("?");
  if (question === -1) return `${text}${pointer}`;

  const sentenceStart = Math.max(
    text.lastIndexOf(". ", question),
    text.lastIndexOf("! ", question),
    text.lastIndexOf("\n", question)
  );
  const cut = sentenceStart >= 0 ? sentenceStart + 1 : 0;

  const before = text.slice(0, cut).trim();
  const after = text.slice(cut).trim();

  return `${before}${pointer}\n\n${after}`;
}

export class SayaSendiriProvider implements AIProvider {
  readonly name = "saya-sendiri";

  async generateResponse(request: AIRequest): Promise<AIResponse> {
    const messages = request.messages ?? [];
    const last = (messages[messages.length - 1]?.content ?? "").toLowerCase();

    // Keselamatan lebih dulu, sebelum aturan topik apa pun.
    if (CRISIS_PATTERNS.some((pattern) => pattern.test(last))) {
      return reply(CRISIS_REPLY);
    }

    if (last.trim().length < 3 || /^[^\p{L}\p{N}]+$/u.test(last)) {
      return reply(SHORT_REPLY);
    }

    const matched = TOPIC_RULES.find((rule) =>
      rule.patterns.some((pattern) => pattern.test(last))
    );

    // RAG ringan: tambahkan pointer edukasi yang relevan bila ada. Tidak
    // pernah untuk jalur krisis, dan isinya sudah disanitasi modul retrieval.
    const pointer = buildKnowledgePointer(last) ?? "";
    const base = matched ? matched.reply : DEFAULT_REPLY;

    return reply(insertPointer(base, pointer));
  }

  async healthCheck(): Promise<boolean> {
    return true;
  }
}
