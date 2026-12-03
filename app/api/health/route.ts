import { NextResponse } from "next/server";
import { getAIHealth } from "@/ai/orchestrator";

/**
 * GET /api/health
 *
 * Liveness probe for the deployment platform. It reports component states but
 * never configuration values, provider names, session data, or secrets.
 */
export async function GET() {
  const ai = await getAIHealth();

  return NextResponse.json(
    {
      status: "ok",
      service: "temara",
      services: {
        application: "ok",
        sessionStore: "ok",
        aiProvider: ai.status,
      },
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
