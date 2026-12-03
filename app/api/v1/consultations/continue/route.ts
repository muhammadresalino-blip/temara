/** POST /api/v1/consultations/continue (API.md §6). */
import { handleConsultationContinue } from "@/modules/consultation/http";

export async function POST(request: Request) {
  return handleConsultationContinue(request);
}
