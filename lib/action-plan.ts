import {
  ACTION_PLAN_DISCLAIMER,
  type ActionPlan,
} from "@/schemas/action-plan.schema";

type Priority = ActionPlan["priorities"][number];
type StoredMessage = { role: string; content: string };

type TopicRule = {
  when: RegExp;
  label: string;
  priority: Priority;
};

/**
 * Deterministic plan skeleton used while the AI provider contract for
 * structured plans is not yet wired in (Milestone 0 decision).
 *
 * It is derived only from the ephemeral in-memory conversation, never stored,
 * and always capped at three priorities. No user text is echoed verbatim into
 * the plan, so the plan cannot leak identifiers or unsafe phrasing back.
 */
const TOPIC_RULES: TopicRule[] = [
  {
    when: /(tidur|insomnia|susah tidur|sulit tidur|begadang)/i,
    label: "pola tidur",
    priority: {
      title: "Atur ulang jam tidur",
      why: "Pola tidur yang teratur sering membuat beban terasa lebih ringan.",
      steps: [
        "Tetapkan satu jam tidur dan jam bangun yang sama",
        "Kurangi layar 30 menit sebelum tidur",
      ],
      category: "DAILY_HABITS",
    },
  },
  {
    when: /(cemas|khawatir|panik|gelisah|overthinking)/i,
    label: "kecemasan",
    priority: {
      title: "Latihan grounding 5-4-3-2-1",
      why: "Grounding membantu pikiran kembali ke saat ini saat cemas memuncak.",
      steps: [
        "Sebutkan 5 hal yang bisa kamu lihat dan 4 yang bisa disentuh",
        "Sebutkan 3 suara, 2 aroma, dan 1 hal yang bisa kamu rasakan",
      ],
      category: "EMOTIONAL_AWARENESS",
    },
  },
  {
    when: /(kerja|tugas|kewalahan|stres|stress|deadline|ujian|sekolah|kampus)/i,
    label: "beban tugas",
    priority: {
      title: "Pecah satu tugas besar",
      why: "Memulai dari satu langkah kecil membuat situasi terasa lebih terkelola.",
      steps: [
        "Tuliskan satu tugas yang paling mendesak",
        "Pecah menjadi langkah yang bisa selesai dalam 10 menit",
      ],
      category: "STRESS_MANAGEMENT",
    },
  },
  {
    when: /(relasi|pasangan|teman|keluarga|orang tua|hubungan|batasan)/i,
    label: "relasi",
    priority: {
      title: "Bicarakan satu batasan",
      why: "Menyampaikan batasan dengan jelas dapat mengurangi beban hubungan.",
      steps: [
        "Tuliskan satu hal yang membuatmu tidak nyaman",
        "Sampaikan dengan kalimat yang dimulai dari perasaanmu",
      ],
      category: "SOCIAL_SUPPORT",
    },
  },
  {
    when: /(sedih|kecewa|hilang|berduka|kosong|menangis)/i,
    label: "emosi yang berat",
    priority: {
      title: "Beri ruang untuk emosi",
      why: "Mengenali dan menamai emosi adalah langkah awal yang sah.",
      steps: [
        "Tuliskan tiga kata yang menggambarkan perasaanmu hari ini",
        "Beri waktu 10 menit untuk bernapas tanpa menilai perasaan itu",
      ],
      category: "EMOTIONAL_AWARENESS",
    },
  },
];

const PROFESSIONAL_SUPPORT_RULE =
  /(psikolog|psikiater|konselor|terapi|bantuan profesional|berbulan|bertahun|setiap hari|tidak bisa berfungsi)/i;

export function buildActionPlan(messages: StoredMessage[]): ActionPlan {
  const userText = messages
    .filter((message) => message.role === "user")
    .map((message) => message.content)
    .join(" ");

  const matched = TOPIC_RULES.filter((rule) => rule.when.test(userText)).slice(0, 3);
  const priorities: Priority[] =
    matched.length > 0
      ? matched.map((rule) => rule.priority)
      : [
          {
            title: "Mulai dari satu langkah kecil",
            why: "Langkah kecil yang realistis lebih mudah dipertahankan daripada rencana besar.",
            steps: [
              "Pilih satu hal yang bisa kamu lakukan hari ini",
              "Tuliskan kapan dan di mana kamu akan melakukannya",
            ],
            category: "STRESS_MANAGEMENT",
          },
        ];

  const topics = matched.map((rule) => rule.label);
  const summary =
    topics.length > 0
      ? `Dari ceritamu, ada beberapa hal yang tampak saling berkaitan: ${topics.join(", ")}. Rencana di bawah adalah langkah kecil yang bisa dicoba, bukan diagnosis.`
      : "Dari ceritamu, kamu sedang menghadapi sesuatu yang terasa berat. Rencana di bawah adalah langkah kecil yang bisa dicoba, bukan diagnosis.";

  const professionalSupport = PROFESSIONAL_SUPPORT_RULE.test(userText)
    ? {
        suggestion: "Pertimbangkan konseling dengan psikolog atau layanan kesehatan mental terdekat.",
        reason:
          "Jika keluhan berlanjut atau mengganggu aktivitas harian, dukungan profesional dapat membantu.",
      }
    : null;

  return {
    summary,
    possibleContributors: topics.map((topic) => `Hal yang berkaitan dengan ${topic}`),
    strengthsAndSupports: ["Kamu sudah mau menceritakan apa yang terasa berat"],
    priorities: priorities.slice(0, 3),
    reflectionPrompts: [
      "Apa satu hal yang bisa aku kendalikan hari ini?",
      "Siapa orang yang bisa aku hubungi jika ini terasa terlalu berat?",
    ],
    professionalSupport,
    disclaimer: ACTION_PLAN_DISCLAIMER,
  };
}
