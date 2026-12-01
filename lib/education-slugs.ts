/**
 * Public education slugs.
 *
 * Kept separate from lib/education.ts so edge/runtime middleware (proxy) can
 * validate the path without importing the Node-only filesystem loader.
 */
export const EDUCATION_SLUGS = [
  "stres",
  "emosi",
  "tidur",
  "relasi",
  "kebiasaan-sehat",
  "mencari-bantuan",
] as const;

export type EducationSlug = (typeof EDUCATION_SLUGS)[number];

export function isEducationSlug(slug: string): slug is EducationSlug {
  return (EDUCATION_SLUGS as readonly string[]).includes(slug);
}
