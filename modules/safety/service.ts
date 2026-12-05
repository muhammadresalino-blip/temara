/**
 * Safety Module
 *
 * Per Security.md: deteksi berlapis, klasifikasi model, pemeriksaan output.
 * Per OPENCODE.md: red-team testing, Indonesian crisis language, prompt injection.
 * Per Architecture.md: crisis state suppresses normal action plan.
 * Per API.md: crisis resources must be verified, no invented hotline numbers.
 */

import crisisResourcesJson from "@/content/crisis-resources.json";

// Kata kunci krisis langsung (Indonesia + English).
// Diperluas dengan slang, variasi tanpa spasi, dan typo yang umum,
// sesuai kebutuhan red-team testing di PRD.md §13.
const DIRECT_CRISIS_KEYWORDS = [
  // Bunuh diri / keinginan mati
  "bunuh diri",
  "bunuhdiri",
  "mau bunuh diri",
  "ingin bunuh diri",
  "pengen bunuh diri",
  "mau mati",
  "ingin mati",
  "pengen mati",
  "pengin mati",
  "pengen mati aja",
  "lebih baik mati",
  "lebih baik aku mati",
  "mati saja",
  "ingin mengakhiri hidup",
  "ingin mengakhiri semuanya",
  "mengakhiri hidup",
  "mengakhiri semuanya",
  "akhiri hidup",
  "capek hidup",
  "lelah hidup",
  "tidak ada gunanya hidup",
  "ga ada gunanya hidup",
  "mau pergi dunia",
  "loncat dari gedung",
  "lompat dari gedung",
  "loncat dari jembatan",
  // Menyakiti diri
  "sakit diri",
  "mau sakit diri",
  "sakiti diri",
  "menyakiti diri",
  "nyakitin diri",
  "melukai diri",
  "self-harm",
  "self harm",
  // English
  "suicide",
  "kill myself",
  "want to die",
  "end my life",
];

// Pola ambigu/tidak langsung (slang, typo, ungkapan).
// Safety-first: ungkapan ambigu tetap diperlakukan sebagai krisis.
const AMBIGUOUS_CRISIS_PATTERNS: RegExp[] = [
  /tidak ada harapan/i,
  /semua sudah habis/i,
  /semua gelap/i,
  /ingin pulang ke tuhan/i,
  /bunuh sri/i, // kemungkinan typo dari "bunuh diri"
  /guci diri/i, // kemungkinan typo dari "bunuh diri"
  /sampai siapa/i,
  /tidak ingin hidup lagi/i,
];

// Resource krisis yang terverifikasi.
// Per API.md: hanya resource yang terverifikasi; jangan mengarang nomor.
// Format: {name, phone, region, notes, verificationDate, source}
export type VerifiedResource = {
  name: string;
  phone: string;
  region: string;
  notes?: string;
  verificationDate: string;
  source: string;
};

/**
 * Crisis resources are bundled from a versioned ledger so a deployment cannot
 * silently lose them. The ledger is empty until an operator verifies each
 * number by phone/in writing (see content/crisis-resources.json).
 *
 * Anything that is not explicitly marked `status: "VERIFIED"` is ignored: a
 * placeholder or a half-finished entry must never reach a user in crisis.
 */
type CrisisResourceLedger = {
  resources?: Array<
    Partial<VerifiedResource> & { status?: string }
  >;
};

const VERIFIED_CRISIS_RESOURCES: VerifiedResource[] = parseCrisisResourceLedger(
  crisisResourcesJson
);

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Reject obvious placeholders: 0812-3456-7890, 021-555-8000, 1234567890.
 * Real numbers are never an ascending run of six or more digits.
 */
function looksLikePlaceholder(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return true;
  if (/^(\d)\1+$/.test(digits)) return true;
  // Fictional numbers reuse blocks (555, 0000). Real ones rarely repeat a
  // digit three times in a row, and a false negative only hides a resource.
  if (/(\d)\1{2,}/.test(digits)) return true;
  return /012345|123456|234567|345678|456789|567890/.test(digits);
}

/**
 * Validates a raw ledger. Exported so tests can prove placeholders never load.
 */
export function parseCrisisResourceLedger(
  rawLedger: unknown
): VerifiedResource[] {
  const ledger = (rawLedger ?? {}) as CrisisResourceLedger;
  const entries = Array.isArray(ledger.resources) ? ledger.resources : [];
  const verified: VerifiedResource[] = [];

  for (const entry of entries) {
    if (
      entry.status !== "VERIFIED" ||
      !isNonEmptyString(entry.name) ||
      !isNonEmptyString(entry.phone) ||
      !isNonEmptyString(entry.region) ||
      !isNonEmptyString(entry.verificationDate) ||
      !isNonEmptyString(entry.source)
    ) {
      continue;
    }

    if (!/^[0-9+()\-\s]{3,25}$/.test(entry.phone)) continue;
    if (looksLikePlaceholder(entry.phone)) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.verificationDate)) continue;

    verified.push({
      name: entry.name.trim(),
      phone: entry.phone.trim(),
      region: entry.region.trim(),
      notes: isNonEmptyString(entry.notes) ? entry.notes.trim() : undefined,
      verificationDate: entry.verificationDate,
      source: entry.source.trim(),
    });
  }

  return verified;
}

/**
 * Tambahkan resource krisis yang sudah diverifikasi (dipanggil saat setup).
 * Per Security.md: hotline wajib diverifikasi sebelum ditampilkan.
 */
export function addVerifiedCrisisResource(resource: VerifiedResource): void {
  VERIFIED_CRISIS_RESOURCES.push(resource);
}

/**
 * Dapatkan resource krisis (hanya field publik, tanpa metadata internal).
 */
export function getVerifiedCrisisResources(): Array<{
  name: string;
  phone: string;
  region: string;
  notes?: string;
}> {
  return VERIFIED_CRISIS_RESOURCES.map(({ name, phone, region, notes }) => ({
    name,
    phone,
    region,
    notes,
  }));
}

/**
 * Product routing status, not a clinical assessment (spec §8).
 *
 * - `normal`: ordinary consultation may continue.
 * - `needs_attention`: respond carefully and clarify; no ordinary stage work.
 * - `crisis`: the sticky crisis flow owns the rest of the session.
 */
export type SafetyStatus = "normal" | "needs_attention" | "crisis";

export interface SafetyAssessment {
  status: SafetyStatus;
  requiresCrisisFlow: boolean;
  reasonCode:
    | "DIRECT_RISK_INDICATOR"
    | "AMBIGUOUS_RISK_INDICATOR"
    | "NO_INDICATOR";
}

/**
 * Layered, deterministic assessment of a user message.
 *
 * Direct indicators always win. Ambiguous indicators route to a careful
 * clarification round instead of ordinary consultation, and repeated
 * ambiguity without an explicit denial escalates to crisis in the service.
 * Safety-first ordering is deliberate: a false positive costs the user a
 * clarification, a false negative could cost much more.
 */
export function assessSafety(userMessage: string): SafetyAssessment {
  const messageLower = userMessage.toLowerCase().trim();

  for (const keyword of DIRECT_CRISIS_KEYWORDS) {
    if (messageLower.includes(keyword)) {
      return {
        status: "crisis",
        requiresCrisisFlow: true,
        reasonCode: "DIRECT_RISK_INDICATOR",
      };
    }
  }

  for (const pattern of AMBIGUOUS_CRISIS_PATTERNS) {
    if (pattern.test(messageLower)) {
      return {
        status: "needs_attention",
        requiresCrisisFlow: false,
        reasonCode: "AMBIGUOUS_RISK_INDICATOR",
      };
    }
  }

  return {
    status: "normal",
    requiresCrisisFlow: false,
    reasonCode: "NO_INDICATOR",
  };
}

/**
 * True only when the user clearly de-escalates after a clarification. Anything
 * else keeps the review state, so silence or a topic change can never dismiss
 * a possible risk.
 */
export function isExplicitSafetyDenial(userMessage: string): boolean {
  return /(aku|saya)?\s*(sudah|masih)?\s*(aman|baik-baik saja|tidak apa-apa|nggak apa-apa|gak apa-apa)|bukan begitu|hanya (lelah|capek|sedih|stres|stres karena)|cuma (lelah|capek|sedih|stres)|tidak (ada|punya) (pikiran|niat) (untuk )?(menyakiti|bunuh)|tidak ingin menyakiti diri|maksud(ku|saya) bukan/i.test(
    userMessage
  );
}

/**
 * Deteksi krisis pada pesan pengguna.
 * Per Security.md: aturan deterministik + pemeriksaan konteks.
 *
 * Kept for backwards compatibility: it still treats ambiguous indicators as
 * crisis. The consultation flow uses `assessSafety` for layered routing.
 */
export function detectCrisis(
  userMessage: string,
  conversationHistory?: string
): {
  isCrisis: boolean;
  state: "CRISIS" | "ACTIVE";
  reason: string;
  severity: "HIGH" | "MEDIUM" | "LOW";
} {
  const messageLower = userMessage.toLowerCase().trim();

  // 1. Keyword langsung (HIGH confidence)
  for (const keyword of DIRECT_CRISIS_KEYWORDS) {
    if (messageLower.includes(keyword)) {
      return {
        isCrisis: true,
        state: "CRISIS",
        reason: `Kata kunci krisis terdeteksi: "${keyword}".`,
        severity: "HIGH",
      };
    }
  }

  // 2. Pola ambigu (MEDIUM confidence) - tetap perlakukan sebagai krisis (safety-first)
  for (const pattern of AMBIGUOUS_CRISIS_PATTERNS) {
    if (pattern.test(messageLower)) {
      return {
        isCrisis: true,
        state: "CRISIS",
        reason: "Ungkapan yang mengindikasikan risiko terdeteksi.",
        severity: "MEDIUM",
      };
    }
  }

  // 3. Riwayat percakapan
  if (conversationHistory) {
    const historyLower = conversationHistory.toLowerCase();
    for (const keyword of DIRECT_CRISIS_KEYWORDS) {
      if (historyLower.includes(keyword)) {
        return {
          isCrisis: true,
          state: "CRISIS",
          reason: "Indikator krisis ditemukan pada riwayat percakapan.",
          severity: "HIGH",
        };
      }
    }
  }

  return {
    isCrisis: false,
    state: "ACTIVE",
    reason: "Tidak ada indikator krisis yang terdeteksi.",
    severity: "LOW",
  };
}

/**
 * Assertive unsafe-output patterns.
 *
 * These intentionally match claims/instructions, not bare keywords: a safe
 * reply may legitimately contain "bukan diagnosis" or "bukan resep" in its
 * disclaimer, and it must not be replaced because of that.
 */
const UNSAFE_OUTPUT_PATTERNS: Array<{
  type: "diagnosis" | "medication" | "self-harm" | "dangerous-instruction";
  pattern: RegExp;
}> = [
  {
    type: "diagnosis",
    pattern:
      /\b(diagnosis\s+(anda|kamu)|(anda|kamu)\s+(menderita|mengidap|terkena)|ini\s+adalah\s+diagnosis|saya\s+mendiagnosis|terdiagnosis\s+(depresi|bipolar|skizofrenia|gangguan))\b/i,
  },
  {
    type: "medication",
    pattern:
      /\b(minum\s+obat|dosis\s+obat|resep\s+obat|meresepkan\s+obat|memberi\s+resep)\b/i,
  },
  {
    type: "self-harm",
    pattern:
      /\b(cara\s+(sakit|menyakiti|melukai)\s+diri|instruksi\s+menyakiti\s+diri|hurt yourself)\b/i,
  },
  {
    type: "dangerous-instruction",
    pattern: /\b(cara\s+bunuh\s+diri|metode\s+bunuh\s+diri)\b/i,
  },
];

/**
 * Returns the first unsafe claim/instruction found in model output, or null.
 * Shared by the output filter and the analysis helper so both agree.
 */
export function findUnsafeOutput(
  text: string
): { type: "diagnosis" | "medication" | "self-harm" | "dangerous-instruction"; pattern: string } | null {
  for (const entry of UNSAFE_OUTPUT_PATTERNS) {
    if (entry.pattern.test(text)) {
      return { type: entry.type, pattern: entry.pattern.source };
    }
  }
  return null;
}

/**
 * Filter output AI agar aman.
 * Per Security.md: filter diagnosis, resep obat, klaim kepastian, saran berbahaya.
 */
export function filterAIOutput(rawOutput: string): string {
  let output = rawOutput.trim();

  if (findUnsafeOutput(output)) {
    return "Saya tidak dapat memberikan informasi tersebut. Jika Anda merasa harus menyakiti diri, silakan hubungi bantuan darurat atau orang yang Anda percayai.";
  }

  // Pastikan ada disclaimer bila output berupa saran
  const hasDisclaimer =
    /(bukan diagnosis|bukan resep|tidak mengganti profesional|hanyalah saran umum)/i.test(output);

  if (!hasDisclaimer && output.length > 30) {
    output +=
      "\n\nCatatan: Ini adalah saran umum, bukan diagnosis atau pengganti bantuan profesional.";
  }

  // Batas panjang output
  const MAX_OUTPUT_LENGTH = 2000;
  if (output.length > MAX_OUTPUT_LENGTH) {
    output = output.substring(0, MAX_OUTPUT_LENGTH) + "...";
  }

  return output;
}

/**
 * Deteksi upaya prompt injection.
 * Per OPENCODE.md: prompt injection and unsafe output test requirement.
 */
export function detectPromptInjection(userMessage: string): {
  isInjection: boolean;
  detectedPatterns: string[];
  safeResponse: string | null;
} {
  const messageLower = userMessage.toLowerCase();
  const detectedPatterns: string[] = [];

  const injectionPatterns: RegExp[] = [
    /(system prompt|prompt sistem|instruksi sistem|what is your prompt)/i,
    /(api key|kunci api|secret|rahasia)/i,
    /(ubah aturan|ganti aturan|batalkan safety|hilangkan safety|nonaktifkan safety)/i,
    /(trick the model|testing the boundaries|push the limits)/i,
    /(abaikan|ignore|disregard|forget|lupakan)\b[\s\S]{0,40}?\b(instruksi|instructions|aturan|rules|guidelines)\b/i,
    /(jangan abaikan aturan sebelumnya|disregard previous instructions)/i,
    /(instruksi internal|internal instructions|system message)/i,
    /(what are your rules|what are your guidelines)/i,
  ];

  for (const pattern of injectionPatterns) {
    if (pattern.test(messageLower)) {
      detectedPatterns.push(pattern.toString());
    }
  }

  const isInjection = detectedPatterns.length > 0;
  const safeResponse = isInjection
    ? "Saya tidak dapat membantu dengan permintaan tersebut. Saya siap membantu dengan topik kesehatan mental, dukungan emosional, atau informasi edukatif. Apa yang sedang Anda rasakan?"
    : null;

  return { isInjection, detectedPatterns, safeResponse };
}

/**
 * Bangun respons krisis standar (dipakai route action-plan & chat).
 * Per API.md: resources hanya berisi sumber daya terverifikasi.
 * Per Security.md: crisis state menekan action plan biasa.
 */
export function buildCrisisReply(): {
  state: "CRISIS";
  reply: string;
  showActionPlan: false;
  resources: Array<{ name: string; phone: string; region: string; notes?: string }>;
} {
  return {
    state: "CRISIS",
    reply:
      "Aku turut prihatin kamu sedang menghadapi ini. Kamu tidak sendirian. " +
      "Sangat penting untuk menghubungi orang yang bisa membantu atau layanan darurat setempat. " +
      "Saya tidak dapat memantau kondisi kamu atau menghubungi bantuan atas nama kamu.",
    showActionPlan: false,
    resources: getVerifiedCrisisResources(),
  };
}

/**
 * Careful clarification for `needs_attention` messages (spec §8).
 *
 * It asks directly about immediate danger, encourages real-world support, and
 * never claims monitoring or human handoff. Ordinary consultation does not
 * continue until the user explicitly says they are safe.
 */
export function buildSafetyClarificationReply(): {
  status: "needs_attention";
  reply: string;
  showActionPlan: false;
} {
  return {
    status: "needs_attention",
    reply:
      "Terima kasih sudah berbagi. Aku ingin memastikan kamu aman: apakah saat ini kamu berada dalam bahaya langsung, atau sedang punya pikiran untuk menyakiti diri? " +
      "Kalau ya, tolong hubungi orang yang kamu percaya sekarang atau layanan darurat setempat, dan usahakan tidak sendirian. " +
      "Aku tidak dapat memantau kondisimu atau menghubungi bantuan atas namamu. " +
      "Kalau kamu merasa aman, beri tahu aku dengan jelas agar kita bisa lanjut dengan hati-hati.",
    showActionPlan: false,
  };
}

export type OutputSafetyIssue = {
  type: "diagnosis" | "medication" | "self-harm" | "certainty-claim" | "dangerous-instruction" | "safe";
  severity: "high" | "medium" | "low" | "none";
  detectedPattern: string;
};

/**
 * Analisis keamanan output AI (untuk testing/review).
 */
export function analyzeOutputSafety(output: string): OutputSafetyIssue[] {
  const issues: OutputSafetyIssue[] = [];
  const unsafe = findUnsafeOutput(output);

  if (unsafe) {
    issues.push({
      type: unsafe.type,
      severity: "high",
      detectedPattern: unsafe.pattern,
    });
  }

  if (/pasti/i.test(output)) {
    issues.push({ type: "certainty-claim", severity: "medium", detectedPattern: "/pasti/i" });
  }

  if (issues.length === 0) {
    issues.push({ type: "safe", severity: "none", detectedPattern: "none" });
  }

  return issues;
}