import { handleSessionCreate } from "@/modules/session/http";

/**
 * POST /api/v1/sessions
 * Creates an anonymous session after the privacy notice is accepted.
 */
export async function POST(request: Request) {
  return handleSessionCreate(request);
}
