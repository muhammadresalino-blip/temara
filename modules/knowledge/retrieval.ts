import { getEducationCatalog } from "@/lib/education";

/**
 * Retrieval ringan di atas konten edukasi lokal.
 *
 * Semua data berasal dari `content/education/*.md` yang sudah dibundel di repo:
 * tidak ada jaringan, tidak ada vector database, dan tidak ada teks pengguna
 * yang keluar dari proses ini. Cukup untuk knowledge base kecil (±35 KB);
 * jika katalog tumbuh besar, ganti implementasi skor tanpa mengubah pemanggil.
 */

export interface KnowledgeSnippet {
  slug: string;
  title: string;
  text: string;
  score: number;
}

/**
 * Dikecualikan sampai D2 selesai: artikel ini memuat klaim nomor bantuan yang
 * belum terverifikasi, jadi isinya tidak boleh dimasukkan ke balasan otomatis.
 */
const EXCLUDED_SLUGS = new Set(["mencari-bantuan"]);

const STOPWORDS = new Set([
  "yang", "dan", "di", "ke", "dari", "untuk", "dengan", "aku", "saya", "kamu",
  "anda", "itu", "ini", "ada", "tidak", "tak", "juga", "bisa", "akan", "sudah",
  "masih", "kalau", "jika", "saat", "karena", "atau", "pada", "dalam", "oleh",
  "merasa", "banget", "sangat", "lebih", "tapi", "tetapi", "nya", "lah", "kah",
  "pun", "per", "hal", "apa", "bagaimana", "kenapa", "mengapa", "kapan",
  "dimana", "mana", "sih", "deh", "ya", "aja", "saja", "gitu", "gak", "nggak",
  "kok", "yg", "dg", "utk", "dll", "sedang", "hari", "kali", "orang", "mau",
  "ingin", "sedikit", "banyak", "sekali",
]);

interface KnowledgeChunk {
  slug: string;
  title: string;
  text: string;
}

let chunkCache: KnowledgeChunk[] | undefined;

/**
 * Ekspansi ringan untuk recall. Bukan stemmer penuh: hanya pasangan kata yang
 * memang sering muncul berbeda bentuk di konten edukasi.
 */
const TERM_EXPANSIONS: Record<string, string[]> = {
  cemas: ["kecemasan", "khawatir", "panik"],
  sedih: ["kesedihan", "duka", "murung"],
  kerja: ["pekerjaan", "kantor", "karier"],
  uang: ["keuangan", "finansial"],
  tidur: ["insomnia", "istirahat"],
  hubungan: ["relasi", "pasangan", "keluarga"],
  stres: ["stress", "tekanan"],
  capek: ["lelah", "kelelahan"],
  takut: ["takut", "ketakutan"],
  marah: ["kemarahan", "kesal"],
};

function expand(term: string): string[] {
  const forms = new Set<string>([term]);

  // Bentuk possessif sederhana: "hubunganku" -> "hubungan".
  for (const suffix of ["ku", "mu", "nya"]) {
    if (term.length > suffix.length + 3 && term.endsWith(suffix)) {
      forms.add(term.slice(0, -suffix.length));
    }
  }

  for (const form of [...forms]) {
    for (const expansion of TERM_EXPANSIONS[form] ?? []) {
      forms.add(expansion);
    }
  }

  return [...forms];
}

function matchesTerm(chunkTerms: Set<string>, queryTerm: string): boolean {
  return expand(queryTerm).some((candidate) => {
    if (chunkTerms.has(candidate)) return true;
    // Prefix matching untuk bentuk berimbuhan yang sederhana (mis. "tidur" vs
    // "tidurnya"), hanya untuk kata yang cukup panjang.
    if (candidate.length < 5) return false;
    for (const chunkTerm of chunkTerms) {
      if (chunkTerm.startsWith(candidate)) return true;
    }
    return false;
  });
}


function terms(text: string): string[] {
  const words = text.toLowerCase().match(/[a-z\u00c0-\u024f]+/g) ?? [];
  return words.filter((word) => word.length >= 3 && !STOPWORDS.has(word));
}

/**
 * Menghapus markdown dan pola nomor telepon. Nomor bantuan tidak boleh muncul
 * di balasan otomatis sebelum ledger krisis terverifikasi (D2).
 */
function sanitize(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`>#]/g, "")
    .replace(/\b(?:119|112|110|113|115|118|911)\b/g, "layanan darurat setempat")
    .replace(/\+?62[\s-]?\d{2,3}[\s-]?\d{3,4}[\s-]?\d{3,4}/g, "layanan darurat setempat")
    .replace(/\b0\d{2,3}[\s-]?\d{3,4}[\s-]?\d{3,4}\b/g, "layanan darurat setempat")
    .replace(/\s+/g, " ")
    .trim();
}

function loadChunks(): KnowledgeChunk[] {
  if (chunkCache) return chunkCache;

  chunkCache = getEducationCatalog().flatMap((article) => {
    if (EXCLUDED_SLUGS.has(article.id)) return [];

    return article.content
      .split(/\n{2,}/)
      .map(sanitize)
      // Hanya prosa: daftar istilah/gejala tanpa kalimat utuh tidak membantu
      // sebagai bacaan pendamping.
      .filter(
        (text) =>
          text.length >= 80 &&
          /[.!?]/.test(text) &&
          (text.match(/ - /g) ?? []).length <= 2
      )
      .map((text) => ({ slug: article.id, title: article.title, text }));
  });

  return chunkCache;
}

/** Mengembalikan potongan paling relevan, maksimal satu per artikel. */
export function searchKnowledge(query: string, limit = 2): KnowledgeSnippet[] {
  const queryTerms = [...new Set(terms(query))];
  if (queryTerms.length === 0) return [];

  const scored: KnowledgeSnippet[] = [];

  for (const chunk of loadChunks()) {
    const chunkTerms = new Set(terms(chunk.text));
    const titleTerms = new Set(terms(chunk.title));

    let score = 0;
    for (const term of queryTerms) {
      if (matchesTerm(chunkTerms, term)) score += 1;
      if (matchesTerm(titleTerms, term)) score += 1;
    }

    if (score > 0) {
      scored.push({ ...chunk, score });
    }
  }

  // Sort stabil: pada skor sama, urutan artikel/paragraf asli dipertahankan
  // sehingga paragraf pembuka yang substantif menang atas catatan penutup.
  scored.sort((a, b) => b.score - a.score);

  const minScore = queryTerms.length >= 3 ? 2 : 1;
  const picked: KnowledgeSnippet[] = [];
  const seen = new Set<string>();

  for (const snippet of scored) {
    if (snippet.score < minScore) break;
    if (seen.has(snippet.slug)) continue;
    seen.add(snippet.slug);
    picked.push(snippet);
    if (picked.length >= limit) break;
  }

  return picked;
}

function excerpt(text: string, max = 180): string {
  if (text.length <= max) return text;

  const cut = text.slice(0, max);
  const lastStop = Math.max(
    cut.lastIndexOf(". "),
    cut.lastIndexOf("! "),
    cut.lastIndexOf("? ")
  );
  if (lastStop > 60) return cut.slice(0, lastStop + 1);

  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : max)}…`;
}

/**
 * Pointer bacaan singkat untuk ditempel di akhir balasan, atau `null` bila
 * tidak ada konten yang cukup relevan.
 */
export function buildKnowledgePointer(query: string): string | null {
  const [snippet] = searchKnowledge(query, 1);
  if (!snippet) return null;

  return (
    `\n\nBacaan terkait di halaman Edukasi Temara ("${snippet.title}"): ` +
    `${excerpt(snippet.text).replace(/\?/g, ".")} Selengkapnya: /education/${snippet.slug}`
  );
}

/** Hanya untuk tes: mengosongkan cache setelah konten berubah. */
export function resetKnowledgeCacheForTests(): void {
  chunkCache = undefined;
}
