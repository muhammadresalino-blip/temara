import { NextResponse } from "next/server";
import { validateSession, refreshSession } from "@/lib/session";

// Import schema validation - will create next
// import { actionPlanSchema } from "@/schemas/action-plan.schema";

// Standard responses per API.md
const SUCCESS_RESPONSE = {
  state: "READY" as const,
  plan: {
    summary: "",
    possibleContributors: [] as string[],
    strengthsAndSupports: [] as string[],
    priorities: [] as Array<{
      title: string;
      why: string;
      steps: string[];
      category?: string;
    }>,
    reflectionPrompts: [] as string[],
    professionalSupport: null as typeof null | {
      suggestion: string;
      reason: string;
    },
    disclaimer: "Ini adalah saran umum, bukan diagnosis atau pengganti bantuan profesional." as const;
  }
};

// POST /api/action-plan - Generates Personalized Action Plan
export async function POST(request: Request) {
  try {
    // Extract session from cookie
    const cookie = request.headers.get("cookie") || "";
    const sessionMatch = cookie.match(/temara_session=([^;]+)/);
    const sessionId = sessionMatch ? sessionMatch[1] : undefined;

    // Validate session
    const validated = validateSession(sessionId);
    if (!validated.valid) {
      return NextResponse.json(
        { type: "SESSION_EXPIRED", message: "Sesi expired atau tidak valid. Silakan mulai sesi baru." },
        { status: 410 }
      );
    }

    // Refresh session TTL after valid activity
    refreshSession(sessionId || "");

    // Safety re-check (per Architecture.md and API.md):
    // - Crisis state suppresses normal action plan
    // - Non-crisis: request structured plan from AI
    
    // TODO: Check if user is in crisis state
    // For now, we'll assume normal state and generate plan
    // In production, this would check the session's crisis state from the consultation
    
    // Parse request body for generate flag
    const body = await request.json();
    const { generate } = body;

    if (generate === false || generate === undefined) {
      return NextResponse.json(
        { message: "Tindakan dibatalkan. Action plan tidak dibuat." },
        { status: 200 }
      );
    }

    // Generate action plan structure (per API.md schema)
    // Maximum three priorities (per Agend.md, Business Flow, Security, API.md)
    // Per Design.md: "Judul 'Langkah kecil yang bisa dicoba', maximal tiga prioritas"
    
    // Simulated action plan - in production this would come from AI provider with safety validation
    const actionPlan = {
      summary: "Kamu sedang menghadapi tekanan dari beberapa tanggung jawab.",
      possibleContributors: ["Beban tugas terasa menumpuk"],
      strengthsAndSupports: [],
      priorities: [
        {
          title: "Pilih satu langkah kecil",
          why: "Memulai dari satu hal dapat membuat situasi terasa lebih terkelola.",
          steps: ["Tuliskan satu tugas yang paling mendesak", "Pecah menjadi langkah 10 menit"],
          category: "STRESS_MANAGEMENT"
        }
      ],
      reflectionPrompts: ["Apa satu hal yang bisa aku kendalikan hari ini?"],
      professionalSupport: null,
      disclaimer: "Ini adalah saran umum, bukan diagnosis atau pengganti bantuan profesional."
    };

    // Validate schema and safety before returning (per API.md)
    // - Server validates schema and safety before returning
    // - Maximum three priorities
    // - Do not save plan in database

    // Check priority count
    const priorityCount = actionPlan.priorities.length;
    if (priorityCount > 3) {
      // Trim to max 3 (should not happen with simulated data, but safety check)
      actionPlan.priorities = actionPlan.priorities.slice(0, 3);
    }

    // Return plan to browser
    return NextResponse.json({
      state: "READY",
      plan: actionPlan
    });
  } catch (error) {
    console.error("Error generating action plan:", error);
    return NextResponse.json(
      { message: "Terjadi kesalahan saat membuat action plan" },
      { status: 500 }
    );
  }
}