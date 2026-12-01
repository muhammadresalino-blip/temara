import { NextResponse, type NextRequest } from "next/server";
import { isEducationSlug } from "./lib/education-slugs";

/**
 * Next.js 16 proxy (formerly middleware).
 *
 * The education article route is partially prerendered, so a notFound() thrown
 * after headers are streamed can surface as a soft 404. Validating the slug
 * here keeps unknown article URLs a hard 404 from the first request, without
 * importing the Node-only filesystem loader into the proxy runtime.
 */
export function proxy(request: NextRequest) {
  const match = request.nextUrl.pathname.match(/^\/education\/([^/]+)\/?$/);

  if (match) {
    const slug = decodeURIComponent(match[1]);
    if (!isEducationSlug(slug)) {
      return new NextResponse(
        '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Halaman tidak ditemukan</title></head><body style="font-family:system-ui;padding:2rem"><h1>Halaman edukasi tidak ditemukan</h1><p><a href="/education">Kembali ke daftar edukasi</a></p></body></html>',
        {
          status: 404,
          headers: { "content-type": "text/html; charset=utf-8" },
        }
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/education/:path*"],
};
