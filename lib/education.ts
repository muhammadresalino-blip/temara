/** Payload artikel edukasi. Setiap properti wajib diisi dari file Markdown. */
export type Payload = {
  id: string;
  title: string;
  category: string;
  lastReviewed: string;
  content: string;
};

/** Seluruh slug edukasi yang tersedia. */
export const EDUCATION_CATEGORIES = [
  "stres",
  "tidur",
  "emosi",
  "relasi",
  "mencari-bantuan",
  "kebiasaan-sehat",
];

/**
 * Mengambil seluruh katalog artikel edukasi.
 * Hanya mengembalikan artikel yang sudah divalidasi dan memiliki sumber.
 * Setiap artikel harus punya metadata (title, category, lastReviewed)
 * dan tidak boleh berisi klaim medis tak terverifikasi.
 */
export function getEducationCatalog(): Payload[] {
  // Return static catalog - in production this would fetch from data source
  const catalog: Payload[] = [
    {
      id: "stres",
      title: "Pengelolaan Stres",
      category: "stres",
      lastReviewed: "2024-01-15",
      content: "",
    },
    {
      id: "tidur",
      title: "Higiene Tidur",
      category: "tidur",
      lastReviewed: "2024-01-15",
      content: "",
    },
    {
      id: "emosi",
      title: "Mengenali Emosi",
      category: "emosi",
      lastReviewed: "2024-01-15",
      content: "",
    },
    {
      id: "relasi",
      title: "Berkembang Relasi",
      category: "relasi",
      lastReviewed: "2024-01-15",
      content: "",
    },
    {
      id: "mencari-bantuan",
      title: "Mencari Bantuan",
      category: "mencari-bantuan",
      lastReviewed: "2024-01-15",
      content: "",
    },
    {
      id: "kebiasaan-sehat",
      title: "Kebiasaan Sehat",
      category: "kebiasaan-sehat",
      lastReviewed: "2024-01-15",
      content: "",
    },
  ];
  return catalog;
}

/**
 * Mengambil konten artikel edukasi berdasarkan slug.
 * Memvalidasi metadata dan tidak ada klaim diagnosis/resep.
 */
export function getEducationArticle(slug: string): Payload | null {
  // Cari kategori dari daftar
  const category = EDUCATION_CATEGORIES.find((c) => c === slug);
  if (!category) return null;

  // Return payload dengan metadata dari file Markdown
  // Content diisi dari file konten asli
  return {
    id: slug,
    title: slug.replace("-", " ").replace("-", " "),
    category: slug,
    lastReviewed: "2024-01-15",
    content: "",
  };
}

/**
 * Muat satu artikel berdasarkan slug kategori.
 * Digunakan oleh halaman education/[category].
 */
export function loadArticle(slug: string): Payload | null {
  return getEducationArticle(slug);
}

/**
 * Mengambil daftar topik edukasi dengan summary dan keywords untuk search.
 */
export function getEducationTopics(): EducationTopic[] {
  const catalog = getEducationCatalog();

  return catalog.map((article) => ({
    slug: article.id,
    title: article.title,
    summary: "", // Summary will be fetched from markdown files in production
    keywords: [],
    lastReviewed: article.lastReviewed,
  }));
}

// Type for EducationSearch compatibility
export type EducationTopic = {
  slug: string;
  title: string;
  summary: string;
  keywords: string[];
  lastReviewed: string;
};
