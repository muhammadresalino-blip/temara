import { NextResponse } from "next/server";
import { getAIHealth } from "@/ai/orchestrator";
import { getSessionStore } from "@/lib/session";

/**
 * GET /api/health
 *
 * Liveness probe for the deployment platform. It reports component states but
 * never configuration values, provider names, session data, or secrets.
 */

async function sessionStoreStatus(): Promise<"ok" | "degraded"> {
  try {
    const store = getSessionStore();
    if (!store.ping) return "ok";
    return (await store.ping()) ? "ok" : "degraded";
  } catch {
    // A misconfigured or unreachable shared store must not expose details.
    return "degraded";
  }
}

export async function GET() {
  const ai = await getAIHealth();
  const sessionStore = await sessionStoreStatus();

  return NextResponse.json(
    {
      status: "ok",
      service: "temara",
      services: {
        application: "ok",
        sessionStore,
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
