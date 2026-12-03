# System Architecture
# Temara

Version: 1.0

## 1. Architecture Goals

Arsitektur harus:
- Modular.
- Mudah diuji.
- Provider-independent.
- Aman.
- Mendukung sesi sementara.
- Mudah dikembangkan.
- Tidak mengikat frontend pada vendor AI tertentu.

## 2. High-Level Architecture

```text
Browser
   |
   v
Next.js Presentation Layer
   |
   v
API Route Handlers
   |
   v
Application Services
   |
   +----------------------+
   |                      |
   v                      v
Session Service      Consultation Service
   |                      |
   v                      v
Temporary Store      Guided Flow Engine
                          |
                          v
                     Safety Engine
                          |
                          v
                     AI Orchestrator
                          |
                          v
                     Provider Registry
                          |
              +-----------+-----------+
              |           |           |
              v           v           v
           Provider A Provider B  Mock Provider

Education Service
   |
   v
Static/Versioned Content
```

## 3. Layer Responsibilities

### Presentation Layer
- Chat interface.
- Session status.
- Consultation stage.
- Action Plan display.
- Education pages.

### API Layer
- Request validation.
- Session authorization.
- Rate limiting.
- Response serialization.

### Application Layer
- Session Service.
- Consultation Service.
- Action Plan Service.
- Education Service.

### Domain Layer
- Consultation stage.
- Safety status.
- Guided Flow rules.
- Action Plan models.

### Infrastructure Layer
- Redis adapter.
- AI provider adapters.
- Logging.
- Configuration.

## 4. Suggested Project Structure

```text
src/
├── app/
│   ├── api/
│   │   └── v1/
│   │       ├── sessions/
│   │       ├── consultations/
│   │       ├── action-plans/
│   │       ├── education/
│   │       └── health/
│   ├── consultation/
│   ├── education/
│   ├── globals.css
│   └── page.tsx
│
├── components/
│   ├── chat/
│   ├── action-plan/
│   ├── session/
│   ├── safety/
│   └── ui/
│
├── modules/
│   ├── session/
│   ├── consultation/
│   ├── guided-flow/
│   ├── safety/
│   ├── action-plan/
│   └── education/
│
├── ai/
│   ├── contracts/
│   ├── providers/
│   ├── registry/
│   └── orchestrator/
│
├── infrastructure/
│   ├── storage/
│   ├── logging/
│   └── config/
│
├── lib/
│   ├── validation/
│   └── errors/
│
└── types/
```

## 5. AI Provider Contract

Semua provider harus mengimplementasikan interface yang sama.

```ts
export interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AIRequest {
  messages: AIMessage[];
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

export interface AIResponse {
  content: string;
  finishReason?: string;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
  };
}

export interface AIProvider {
  readonly name: string;

  generateResponse(
    request: AIRequest
  ): Promise<AIResponse>;

  healthCheck(): Promise<boolean>;
}
```

## 6. Provider Registry

```ts
import type { AIProvider } from "./contracts";

export class ProviderRegistry {
  private providers = new Map<string, AIProvider>();

  register(provider: AIProvider): void {
    this.providers.set(provider.name, provider);
  }

  get(name: string): AIProvider {
    const provider = this.providers.get(name);

    if (!provider) {
      throw new Error("AI_PROVIDER_NOT_FOUND");
    }

    return provider;
  }
}
```

Jangan mengikat Consultation Service ke implementasi provider tertentu.

## 7. Provider Selection

Konfigurasi:

```env
AI_PROVIDER=mock
AI_MODEL=
AI_API_KEY=
```

Provider dipilih di server saat aplikasi dimulai.

Jangan mengizinkan browser mengirim nama provider arbitrer untuk mengakses provider internal.

## 8. Guided Consultation Domain

```ts
export type ConsultationStage =
  | "opening"
  | "understanding"
  | "exploration"
  | "reflection"
  | "recommendation"
  | "action_plan"
  | "closing";

export type ConsultationAction =
  | "ask_follow_up"
  | "reflect"
  | "offer_recommendation"
  | "generate_action_plan"
  | "close";
```

Flow engine harus adaptif.

Tahap tidak boleh menjadi checklist yang memaksa pengguna menyelesaikan seluruh proses.

## 9. Safety Engine

```ts
export interface SafetyAssessment {
  status:
    | "normal"
    | "needs_attention"
    | "immediate_risk"
    | "unknown";

  requiresHumanSupport: boolean;
  reasonCode?: string;
}
```

Safety Engine dijalankan sebelum respons normal diproses.

Jika status immediate_risk, sistem mengarahkan respons ke crisis handler.

## 10. Session Service

Kontrak:

```ts
export interface SessionStore {
  create(
    session: AnonymousSession,
    ttlSeconds: number
  ): Promise<void>;

  get(
    sessionId: string
  ): Promise<AnonymousSession | null>;

  update(
    sessionId: string,
    session: AnonymousSession,
    ttlSeconds: number
  ): Promise<void>;

  delete(
    sessionId: string
  ): Promise<void>;
}
```

Gunakan Redis atau penyimpanan sementara setara.

TTL storage harus mempertimbangkan idle expiry dan absolute expiry.

## 11. Context Management

Simpan hanya konteks yang diperlukan untuk melanjutkan konsultasi.

Contoh:

```ts
export interface ConsultationContext {
  stage: ConsultationStage;
  summary: string;
  lastQuestion?: string;
  exploredTopics: string[];
  safetyStatus: SafetyAssessment["status"];
}
```

Jangan memasukkan seluruh riwayat percakapan tanpa batas ke setiap request AI.

Gunakan batas token dan ringkasan yang diperbarui secara terkontrol.

## 12. Action Plan Engine

```ts
export interface ActionItem {
  title: string;
  description: string;
}

export interface ActionPlan {
  title: string;
  summary: string;
  possibleFactors: string[];
  strengths: string[];
  actions: ActionItem[];
  selfCare: string[];
  reflectionQuestions: string[];
  professionalSupport: string | null;
  disclaimer: string;
}
```

Validasi:
- Maksimal tiga actions.
- Summary harus netral.
- Possible factors tidak boleh ditulis sebagai diagnosis.
- Tidak boleh berisi resep obat.
- Tidak dibuat pada crisis flow sebagai pengganti bantuan segera.

## 13. Error Handling

Gunakan error terstruktur:

```ts
export type AppErrorCode =
  | "SESSION_NOT_FOUND"
  | "SESSION_EXPIRED"
  | "RATE_LIMITED"
  | "INVALID_REQUEST"
  | "AI_PROVIDER_UNAVAILABLE"
  | "AI_TIMEOUT"
  | "OUTPUT_INVALID"
  | "SAFETY_FLOW_ACTIVE";
```

Jangan mengembalikan stack trace ke browser.

## 14. Reliability

- Timeout untuk provider.
- Circuit breaker jika diperlukan.
- Health check.
- Batas token.
- Batas ukuran input.
- Retry hanya untuk error yang aman diulang.
- Jangan blind retry pada request konsultasi yang dapat menimbulkan respons atau biaya ganda.

## 15. Architecture Testing

Uji:
- Setiap provider adapter.
- Provider registry.
- Guided Flow Engine.
- Session expiration.
- Safety Engine.
- Action Plan validation.
- API contract.
