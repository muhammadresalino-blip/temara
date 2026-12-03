/** POST /api/v1/consultations/messages (API.md §5). */
import { handleConsultationMessage } from "@/modules/consultation/http";

export async function POST(request: Request) {
  return handleConsultationMessage(request);
}
