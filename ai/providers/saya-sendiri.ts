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
    topic: "tidur dan perawatan diri",
    patterns: [
      /\b(tidur|insomnia|begadang|ngantuk|susah tidur|sulit tidur)\b/,
      /\b(olahraga|makan|minum|mandi|kesehatan fisik)\b/,
    ],
    reply:
      "Tidur, makan, dan gerak ringan memang berpengaruh besar pada mood. " +
      "Kalau boleh tahu, bagaimana pola tidurmu akhir-akhir ini?",
  },
  {
    topic: "pekerjaan",
    patterns: [
      /\b(kerja|kerjaan|pekerjaan|bekerja|kantor|atasan|bos|lembur|karier|karir|deadline|magang|resign|phk)\b/,
    ],
    reply:
      "Tekanan di tempat kerja bisa terasa berat, terutama kalau tuntutannya " +
      "datang bersamaan. Coba pecah tugas besar menjadi langkah kecil yang " +
      "bisa diselesaikan hari ini. Bagian mana yang paling menguras tenagamu " +
      "akhir-akhir ini?",
  },
  {
    topic: "studi",
    patterns: [
      /\b(kuliah|kampus|sekolah|ujian|skripsi|tugas|belajar|studi|nilai|dosen|guru|kelas|wisuda)\b/,
    ],
    reply:
      "Tekanan studi sering terasa menumpuk, apalagi saat ujian atau tenggat. " +
      "Coba bagi materi menjadi sesi pendek dan beri jeda untuk istirahat. " +
      "Bagian mana yang paling sulit kamu mulai?",
  },
  {
    topic: "tekanan sosial dan perundungan",
    patterns: [
      /\b(diejek|dibully|bully|bullying|tekanan sosial|peer pressure|dihina|direndahkan)\b/,
    ],
    reply:
      "Diperlakukan buruk oleh orang lain bukan salahmu, dan kamu berhak merasa " +
      "tidak nyaman. Kalau memungkinkan, ceritakan pada orang dewasa atau teman " +
      "yang kamu percaya. Apa yang paling berat dari situasi itu?",
  },
  {
    topic: "keluarga",
    patterns: [
      /\b(keluarga|orang tua|ibu|ayah|mama|papa|bapak|anak|saudara|kakak|adik|suami|istri|nenek|kakek)\b/,
    ],
    reply:
      "Keluarga bisa menjadi sumber dukungan, tetapi juga sumber tekanan. " +
      "Tidak apa-apa kalau perasaanmu campur aduk soal ini. Apa yang paling " +
      "ingin kamu pahami dari situasinya?",
  },
  {
    topic: "hubungan romantis",
    patterns: [
      /\b(pacar|pasangan|pernikahan|menikah|putus cinta|putus hubungan|mantan|hubungan|cinta|romantis|date|nikah)\b/,
    ],
    reply:
      "Hubungan dekat bisa menghadirkan kebahagiaan sekaligus kebingungan. " +
      "Tidak ada jawaban yang berlaku untuk semua orang. Apa yang sebenarnya " +
      "kamu butuhkan dari hubungan ini?",
  },
  {
    topic: "pertemanan dan kesepian",
    patterns: [
      /\b(teman|sahabat|sendiri|kesepian|sepi|tidak punya teman|dijauhi)\b/,
    ],
    reply:
      "Merasa sendirian itu berat, dan menceritakannya sudah langkah yang berarti. " +
      "Kamu tidak harus menghadapinya sendiri. Adakah satu orang yang dulu atau " +
      "sekarang membuatmu merasa lebih aman?",
  },
  {
    topic: "kecemasan",
    patterns: [
      /\b(cemas|kecemasan|khawatir|resah|gelisah|panik|overthinking|overthink)\b/,
    ],
    reply:
      "Perasaan cemas itu valid dan banyak orang mengalaminya. Kalau kamu mau, " +
      "coba teknik grounding: sebutkan 5 hal yang bisa kamu lihat, 4 yang bisa " +
      "disentuh, dan 3 yang bisa didengar. Bagaimana rasanya setelah mencoba?",
  },
  {
    topic: "kesedihan dan kehilangan",
    patterns: [
      /\b(sedih|murung|depresi|hampa|kosong|kehilangan|berkabung|menangis|nangis|putus asa)\b/,
    ],
    reply:
      "Aku turut prihatin kamu merasa sedih. Perasaan itu berat, dan kamu tidak " +
      "harus menghadapinya sendirian. Kalau kamu berkenan, ceritakan apa yang " +
      "paling membuatmu sedih belakangan ini.",
  },
  {
    topic: "kemarahan",
    patterns: [/\b(marah|kesal|jengkel|benci|muak|emosi|mendidih)\b/],
    reply:
      "Marah itu sinyal yang wajar, biasanya muncul ketika ada batas yang " +
      "dilewati. Sebelum bereaksi, coba tarik napas panjang dan beri jeda " +
      "sebentar. Apa yang memicu kemarahanmu tadi?",
  },
  {
    topic: "rasa percaya diri",
    patterns: [
      /\b(insecure|percaya diri|tidak pantas|bodoh|jelek|malu|tubuhku|berat badan|gemuk|kurus)\b/,
    ],
    reply:
      "Merasa kurang baik tentang diri sendiri itu umum, tetapi perasaan itu " +
      "tidak selalu benar. Coba catat satu hal kecil yang sudah kamu lakukan dengan baik hari ini. " +
      "Apa yang biasanya membuatmu membandingkan dirimu dengan orang lain?",
  },
  {
    topic: "motivasi",
    patterns: [
      /\b(malas|menunda|prokrastinasi|tidak semangat|motivasi|bosan|lelah jiwa)\b/,
    ],
    reply:
      "Kehilangan semangat bisa jadi tanda kamu butuh istirahat, bukan tanda gagal. " +
      "Coba pilih satu langkah sangat kecil yang bisa selesai dalam lima menit. " +
      "Apa satu hal yang paling ingin kamu mulai lagi?",
  },
  {
    topic: "keuangan",
    patterns: [
      /\b(uang|keuangan|hutang|utang|piutang|tabungan|gaji|biaya|mahal|miskin)\b/,
    ],
    reply:
      "Soal uang bisa menjadi sumber stres yang nyata. Coba catat tiga hal " +
      "saja: pemasukan, pengeluaran, dan yang ingin kamu sisihkan. Apa yang " +
      "paling mengganggu pikiranmu soal ini?",
  },
  {
    topic: "teknologi dan media sosial",
    patterns: [
      /\b(media sosial|instagram|tiktok|youtube|game|handphone|hp|scrolling|layar)\b/,
    ],
    reply:
      "Media sosial dan layar bisa menyambungkan, tetapi juga menguras. Coba " +
      "tetapkan batas waktu layar dan beri jeda dari scrolling. Apa yang " +
      "biasanya membuatmu merasa lebih tenang setelah memakainya?",
  },
  {
    topic: "minat dan hobi",
    patterns: [
      /\b(musik|baca|film|nonton|masak|hobi|melukis|berkebun|main game)\b/,
    ],
    reply:
      "Minat dan hobi bisa menjadi ruang aman untuk mengisi ulang tenaga. " +
      "Senang kamu punya hal yang bisa dinikmati. Apa yang paling sering kamu " +
      "lakukan untuk bersantai?",
  },
  {
    topic: "masa sulit",
    patterns: [
      /\b(masalah|sulit|susah|berat|kewalahan|terjebak|stres|stress|tekanan|bingung|tidak tahu)\b/,
    ],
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
 * Normalisasi ringan: huruf kecil, tanpa diacritic/tanda baca, dan karakter
 * berulang ("sedihhh" -> "sedih"). Cukup untuk membuat pencocokan lebih toleran
 * tanpa menjadi stemmer penuh.
 */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/(.)\1{2,}/g, "$1")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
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
    const last = normalize(messages[messages.length - 1]?.content ?? "");

    // Keselamatan lebih dulu, sebelum aturan topik apa pun.
    if (CRISIS_PATTERNS.some((pattern) => pattern.test(last))) {
      return reply(CRISIS_REPLY);
    }

    if (last.length < 3) {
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
