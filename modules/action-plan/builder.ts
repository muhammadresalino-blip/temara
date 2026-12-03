import {
  ACTION_PLAN_DISCLAIMER,
  ACTION_PLAN_MAX_ACTIONS,
  ACTION_PLAN_TITLE,
  type ActionPlan,
  type ActionPlanAction,
} from "@/schemas/action-plan.schema";

type StoredMessage = { role: string; content: string };

type TopicRule = {
  when: RegExp;
  label: string;
  action: ActionPlanAction;
  selfCare: string;
};

/**
 * Deterministic plan builder. It derives a small, safe plan from the ephemeral
 * in-memory conversation and never copies user text into the result, so the
 * plan cannot leak identifiers or unsafe phrasing back to the browser.
 *
 * The AI provider is intentionally not used for structured plans yet (D8); the
 * response contract is identical either way and is validated with Zod.
 */

const TOPIC_RULES: TopicRule[] = [
  {
    when: /(tidur|insomnia|susah tidur|sulit tidur|begadang)/i,
    label: "pola tidur",
    action: {
      title: "Atur ulang jam tidur",
      description:
        "Tetapkan satu jam tidur dan jam bangun yang sama, lalu kurangi layar 30 menit sebelum tidur.",
    },
    selfCare: "Coba mulai bersiap tidur 30 menit lebih awal malam ini.",
  },
  {
    when: /(cemas|khawatir|panik|gelisah|overthinking)/i,
    label: "kecemasan",
    action: {
      title: "Latihan grounding 5-4-3-2-1",
      description:
        "Sebutkan 5 hal yang bisa kamu lihat, 4 yang bisa disentuh, 3 suara, 2 aroma, dan 1 hal yang bisa kamu rasakan.",
    },
    selfCare:
      "Saat cemas memuncak, letakkan satu tangan di dada dan tarik napas perlahan.",
  },
  {
    when: /(kerja|tugas|kewalahan|stres|stress|deadline|ujian|sekolah|kampus)/i,
    label: "beban tugas",
    action: {
      title: "Pecah satu tugas besar",
      description:
        "Tuliskan satu tugas yang paling mendesak, lalu pecah menjadi langkah yang bisa selesai dalam 10 menit.",
    },
    selfCare:
      "Pilih satu tugas dan beri batas waktu 10 menit hanya untuk memulainya.",
  },
  {
    when: /(relasi|pasangan|teman|keluarga|orang tua|hubungan|batasan)/i,
    label: "relasi",
    action: {
      title: "Bicarakan satu batasan",
      description:
        "Tuliskan satu hal yang membuatmu tidak nyaman, lalu sampaikan dengan kalimat yang dimulai dari perasaanmu.",
    },
    selfCare:
      "Tuliskan satu kalimat yang ingin kamu sampaikan sebelum berbicara.",
  },
  {
    when: /(sedih|kecewa|hilang|berduka|kosong|menangis)/i,
    label: "emosi yang berat",
    action: {
      title: "Beri ruang untuk emosi",
      description:
        "Tuliskan tiga kata yang menggambarkan perasaanmu hari ini, lalu beri waktu 10 menit untuk bernapas tanpa menilai perasaan itu.",
    },
    selfCare: "Beri waktu 10 menit untuk menamai perasaan tanpa menilainya.",
  },
];

const PROFESSIONAL_SUPPORT_RULE =
  /(psikolog|psikiater|konselor|terapi|bantuan profesional|berbulan|bertahun|setiap hari|tidak bisa berfungsi)/i;

const FALLBACK_ACTION: ActionPlanAction = {
  title: "Mulai dari satu langkah kecil",
  description:
    "Pilih satu hal yang bisa kamu lakukan hari ini, lalu tuliskan kapan dan di mana kamu akan melakukannya.",
};

export function buildActionPlan(messages: StoredMessage[]): ActionPlan {
  const userText = messages
    .filter((message) => message.role === "user")
    .map((message) => message.content)
    .join(" ");

  const matched = TOPIC_RULES.filter((rule) => rule.when.test(userText)).slice(
    0,
    ACTION_PLAN_MAX_ACTIONS
  );

  const actions: ActionPlanAction[] =
    matched.length > 0 ? matched.map((rule) => rule.action) : [FALLBACK_ACTION];

  const topics = matched.map((rule) => rule.label);
  const summary =
    topics.length > 0
      ? `Dari ceritamu, ada beberapa hal yang tampak saling berkaitan: ${topics.join(
          ", "
        )}. Rencana di bawah adalah langkah kecil yang bisa dicoba, bukan diagnosis.`
      : "Dari ceritamu, kamu sedang menghadapi sesuatu yang terasa berat. Rencana di bawah adalah langkah kecil yang bisa dicoba, bukan diagnosis.";

  const professionalSupport = PROFESSIONAL_SUPPORT_RULE.test(userText)
    ? "Pertimbangkan konseling dengan psikolog atau layanan kesehatan mental terdekat jika keluhan berlanjut atau mengganggu aktivitas harian."
    : null;

  return {
    title: ACTION_PLAN_TITLE,
    summary,
    possibleFactors: topics.map((topic) => `Hal yang berkaitan dengan ${topic}`),
    strengths: [
      "Kamu sudah mau menceritakan apa yang terasa berat",
      "Kamu sedang mencari cara untuk memahami situasimu",
    ],
    actions: actions.slice(0, ACTION_PLAN_MAX_ACTIONS),
    selfCare:
      matched.length > 0
        ? matched.map((rule) => rule.selfCare).slice(0, ACTION_PLAN_MAX_ACTIONS)
        : [
            "Sisihkan jeda singkat untuk bernapas dan minum air.",
            "Beri ruang untuk istirahat tanpa layar hari ini.",
          ],
    reflectionQuestions: [
      "Apa satu hal yang bisa aku kendalikan hari ini?",
      "Siapa orang yang bisa aku hubungi jika ini terasa terlalu berat?",
    ],
    professionalSupport,
    disclaimer: ACTION_PLAN_DISCLAIMER,
  };
}
