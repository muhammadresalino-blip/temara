import { NextResponse } from "next/server";
import { getEducationItems } from "@/lib/education";

/**
 * GET /api/v1/education
 *
 * Mengembalikan katalog ringkas artikel edukasi (API.md §8).
 */
export async function GET() {
  return NextResponse.json({ items: getEducationItems() });
}
