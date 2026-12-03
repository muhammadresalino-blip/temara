import { handleActionPlanRequest } from "@/modules/action-plan/http";

/**
 * POST /api/v1/action-plans
 *
 * Request: `{ "intent": "generate" }`. The session comes from the HttpOnly
 * cookie, and the plan is returned to the browser only (API.md §7).
 */
export async function POST(request: Request) {
  return handleActionPlanRequest(request, "v1");
}
