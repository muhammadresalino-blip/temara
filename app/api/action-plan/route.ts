import { NextResponse } from "next/server";
import {
  validateSession,
  refreshSession,
  getMessages,
  isCrisis,
} from "@/lib/session";
import { getSessionId } from "@/lib/http";
import { buildCrisisReply } from "@/lib/safety";
import { buildActionPlan } from "@/lib/action-plan";
import {
  actionPlanSchema,
} from "@/schemas/action-plan.schema";

/**
 * POST /api/action-plan
 *
 * Generates a Personalized Action Plan. Per API.md, Architecture.md,
 * Business Flow and Agend.md:
 * - Requires an active, non-expired session.
 * - Crisis state suppresses the ordinary action plan.
 * - Maximum three priorities.
 * - The plan is returned to the browser only; it is never persisted on the server.
 */
export async function POST(request: Request) {
  try {
    const sessionId = getSessionId(request);

    const validated = validateSession(sessionId);
    if (!validated.valid || !sessionId) {
      return NextResponse.json(
        {
          type: "SESSION_EXPIRED",
          message: "Sesi expired atau tidak valid. Silakan mulai sesi baru.",
        },
        { status: 410 }
      );
    }

    // Refresh idle TTL only after a valid request.
    refreshSession(sessionId);

    // Crisis overrides the ordinary plan for the rest of the session.
    if (isCrisis(sessionId)) {
      return NextResponse.json(buildCrisisReply());
    }

    let body: { generate?: boolean } = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    if (body.generate === false) {
      return NextResponse.json({
        state: "CANCELLED",
        message: "Action plan tidak dibuat. Kamu bisa melanjutkan percakapan kapan saja.",
      });
    }

    // The plan is derived from the ephemeral in-memory conversation and is
    // never persisted. When a provider is wired in for structured plans
    // (Milestone 0 decision), the adapter must return this same shape and the
    // server must validate it before responding.
    const candidatePlan = buildActionPlan(getMessages(sessionId));

    // Runtime schema validation before returning (API.md, Security.md).
    const parsed = actionPlanSchema.safeParse(candidatePlan);
    if (!parsed.success) {
      return NextResponse.json(
        {
          type: "AI_UNAVAILABLE",
          message: "Action plan tidak dapat dibuat saat ini. Kamu tetap bisa mengakses edukasi.",
        },
        { status: 503 }
      );
    }

    // Enforce the maximum of three priorities even if the schema were relaxed.
    const plan = { ...parsed.data, priorities: parsed.data.priorities.slice(0, 3) };

    return NextResponse.json({ state: "READY", plan });
  } catch {
    // Never echo provider internals or user content.
    console.error("Error generating action plan");
    return NextResponse.json(
      {
        type: "AI_UNAVAILABLE",
        message: "Maaf, action plan tidak dapat dibuat saat ini. Kamu tetap bisa mengakses edukasi.",
      },
      { status: 503 }
    );
  }
}
