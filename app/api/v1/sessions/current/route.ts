import {
  handleSessionCurrent,
  handleSessionDelete,
} from "@/modules/session/http";

/**
 * GET    /api/v1/sessions/current
 * DELETE /api/v1/sessions/current
 *
 * The session is identified only by the HttpOnly cookie.
 */
export async function GET(request: Request) {
  return handleSessionCurrent(request);
}

export async function DELETE(request: Request) {
  return handleSessionDelete(request);
}
