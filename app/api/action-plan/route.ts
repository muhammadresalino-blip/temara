import { handleActionPlanRequest } from "@/modules/action-plan/http";

/**
 * POST /api/action-plan
 *
 * Legacy alias for `/api/v1/action-plans`. It keeps the old response shape
 * (`{ state, plan }` / `{ state: "CANCELLED" }`) while using the same service.
 */
export async function POST(request: Request) {
  return handleActionPlanRequest(request, "legacy");
}
