import { NextResponse } from "next/server";
import { validateSession, refreshSession } from "@/lib/session";
import { checkRateLimit } from "@/lib/rate-limit";

// Import the safety module - will create next
// import { checkCrisis, generateCrisisResponse } from "@/lib/safety";

// Standard error responses per API.md
const ERROR_RESPONSES = {
  VALIDATION_ERROR: { type: "VALIDATION_ERROR", message: "Validasi gagal" },
  CONSENT_REQUIRED: { type: "CONSENT_REQUIRED", message: "Sesi tidak valid" },
  SESSION_NOT_FOUND: { type: "SESSION_NOT_FOUND", message: "Sesi tidak ditemukan" },
  SESSION_EXPIRED: { type: "SESSION_EXPIRED", message: "Sesi telah expired" },
  RATE_LIMITED: { type: "RATE_LIMITED", message: "Terlalu banyak permintaan" },
  AI_UNAVAILABLE: { type: "AI_UNAVAILABLE", message: "Penawaran AI sementara tidak tersedia" };
};

// POST /api/chat - Handles user message in consultation
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { message } = body;

    if (!message || typeof message !== "string") {
      return NextResponse.json(
        { type: "VALIDATION_ERROR", message: "Pesan wajib berupa teks" },
        { status: 400 }
      );
    }

    // Extract session from cookie
    // Per API.md: session token in Secure, HttpOnly, SameSite cookie
    const cookie = request.headers.get("cookie") || "";
    const sessionMatch = cookie.match(/temara_session=([^;]+)/);
    const sessionId = sessionMatch ? sessionMatch[1] : undefined;

    // Validate session
    const validated = validateSession(sessionId);
    if (!validated.valid) {
      const reason = validated.timeRemaining
        ? `Sesi expired. Sisa: ${validated.timeRemaining.idleSeconds} detik idle`
        : "Sesi tidak ditemukan atau invalid";
      return NextResponse.json(
        { type: "SESSION_EXPIRED", message: reason },
        { status: 410 }
      );
    }

    // Rate limit check per session
    const ip = "127.0.0.1"; // Would extract from request headers
    const rateCheck = checkRateLimit(ip, sessionId);
    if (rateCheck.limited) {
      return NextResponse.json(
        { type: "RATE_LIMITED", message: "Terlalu banyak pesan, coba lagi dalam beberapa menit" },
        { status: 429 }
      );
    }

    // Refresh session idle TTL after valid activity
    refreshSession(sessionId || "");

    // --- SAFETY PRE-CHECK ---
    // Per Architecture.md: "Safety pre-check"
    // - Crisis signal: crisis response, no ordinary action plan
    // - Otherwise: AI provider call
    
    // TODO: Implement crisis detection from user input
    // For now, we'll check for obvious crisis indicators
    const lowerMessage = message.toLowerCase();
    
    // Simple deterministic crisis check (per Security.md: "aturan deterministik + klasifikasi model + pemeriksaan output")
    // In production, this would be more sophisticated with model classification
    const crisisIndicators = [
      "bunuh diri", "mau bunuh diri", "menginginkan mati", "self-harm",
      "sakit diri", "menggugat diri", "mengayunkan liang"
    ];
    
    const isCrisis = crisisIndicators.some(indicator => lowerMessage.includes(indicator));
    
    // If crisis state, suppress normal action plan and return crisis response
    if (isCrisis) {
      // TODO: Generate proper crisis response with verified resources
      // Per Security.md: "Prioritaskan keselamatan, hentikan action plan umum"
      // Per API.md: resources must contain only verified local resources
      
      const crisisReply = "Aku turut prihatin kamu sedang menghadapi ini. Kamu tidak sendirian. " +
        "Sangat penting untuk Anda menghubungi orang yang bisa membantu atau layanan darurat.";
      
      return NextResponse.json({
        state: "CRISIS",
        reply: crisisReply,
        showActionPlan: false,
        resources: [] // Akan diisi dengan sumber daya yang diverifikasi
      });
    }

    // --- NORMAL AI PROVIDER CALL ---
    // Per Architecture.md: "AI provider call"
    // - Provider called only from backend
    // - Bounded retry only for safe transient errors
    // - Circuit breaker if provider unhealthy
    // - Provider timeout
    
    // TODO: Actual AI provider integration
    // For now, return a simulated empathetic response
    
    const empathyResponses = [
      "Terima kasih sudah menceritakannya. Saya dengar Anda",
      "Saya mengerti perasaan Anda, dan itu wajar merasa begitu",
      "Terima kasih bahwa Anda berbagi perasaan ini dengan saya. Bagaimana saya bisa membantu lebih lanjut?",
    ];
    
    const randomIndex = Math.floor(Math.random() * empathyResponses.length);
    const reply = empathyResponses[randomIndex];
    
    // Update TTL
    refreshSession(sessionId || "");
    
    return NextResponse.json({
      state: "ACTIVE",
      reply,
      remainingIdleSeconds: 1800, // 30 menit
    });
  } catch (error) {
    console.error("Error in chat endpoint:", error);
    return NextResponse.json(
      { type: "AI_UNAVAILABLE", message: "Maaf, terjadi kesalahan. Silakan coba lagi atau akses edukasi." },
      { status: 503 }
    );
  }
}