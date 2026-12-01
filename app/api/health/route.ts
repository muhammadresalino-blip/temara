import { NextResponse } from "next/server";

/**
 * GET /api/health
 *
 * Liveness probe for the deployment platform. It intentionally returns no
 * configuration, provider, or session detail (DEPLOYMENT.md: allow metrics only,
 * never conversation content or secrets).
 */
export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "temara",
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
