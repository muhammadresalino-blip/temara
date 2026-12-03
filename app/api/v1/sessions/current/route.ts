/**
 * GET    /api/v1/sessions/current
 * DELETE /api/v1/sessions/current
 *
 * The session is identified only by the HttpOnly cookie.
 */
export { GET, DELETE } from "@/app/api/sessions/route";
