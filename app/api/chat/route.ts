import { NextResponse } from "next/server";
import { handleConsultationMessage } from "@/modules/consultation/http";

/**
 * POST /api/chat — legacy adapter for `/api/v1/consultations/messages`.
 *
 * The guided-consultation service owns the stage, safety, and provider flow.
 * This route keeps the previous response keys (`state`, `reply`, `resources`,
 * `showActionPlan`) until the frontend and clients finish the v1 migration (D6).
 */
export async function POST(request: Request) {
  const response = await handleConsultationMessage(request);

  if (!response.ok) {
    return response;
  }

  const data = await response.json();

  return NextResponse.json(
    {
      state: data.safety?.status === "crisis" ? "CRISIS" : "ACTIVE",
      reply: data.message,
      resources: Array.isArray(data.resources) ? data.resources : [],
      showActionPlan: data.showActionPlan ?? data.safety?.status !== "crisis",
      consultation: data.consultation,
      safety: data.safety,
    },
    { headers: { "cache-control": "no-store" } }
  );
}
