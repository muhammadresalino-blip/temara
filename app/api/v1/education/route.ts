import { getEducationCatalog } from "@/lib/education";
import { NextResponse } from "next/server";

/**
 * GET /api/v1/education
 *
 * Mengembalikan katalog lengkap artikel edukasi.
 */
export async function GET() {
  const catalog = getEducationCatalog();
  return NextResponse.json({ catalog });
}
