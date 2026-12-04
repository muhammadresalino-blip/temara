import { NextResponse } from "next/server";
import { getEducationArticle } from "@/lib/education";
import { jsonError } from "@/lib/http";

/**
 * GET /api/v1/education/[slug]
 *
 * Mengembalikan konten artikel edukasi per slug. Artikel tidak bergantung
 * pada provider AI, sehingga tetap tersedia saat AI mati.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const article = getEducationArticle(slug);

  if (!article) {
    return jsonError(
      request,
      "NOT_FOUND",
      "Artikel edukasi tidak ditemukan.",
      404
    );
  }

  return NextResponse.json({ article });
}
