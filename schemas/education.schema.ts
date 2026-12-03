import { z } from "zod";

/** Schema for a single education article payload. */
export const educationArticleSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  category: z.string().min(1),
  lastReviewed: z.string().min(1),
  content: z.string().min(1),
});

export type EducationArticle = z.infer<typeof educationArticleSchema>;

/** Summary catalog entry. */
export const educationCatalogEntrySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  category: z.string().min(1),
  lastReviewed: z.string().min(1),
});

export type CatalogEntry = z.infer<typeof educationCatalogEntrySchema>;

export const EDUCATION_CATEGORIES = [
  "stres",
  "tidur",
  "emosi",
  "relasi",
  "mencari-bantuan",
  "kebiasaan-sehat",
] as const;

export type EducationCategory = typeof EDUCATION_CATEGORIES[number];

/** Payload artikel edukasi yang digunakan di seluruh modul. */
export type Payload = {
  id: string;
  title: string;
  category: string;
  lastReviewed: string;
  content: string;
};
