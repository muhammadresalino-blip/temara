import { NextResponse } from "next/server";

/**
 * GET /api/v1/education/[slug]
 *
 * Mengembalikan konten artikel edukasi per slug.
 */
export async function GET() {
  return NextResponse.json({ article: null });
}
