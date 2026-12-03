# API Specification
# Temara

Base URL:

```text
/api/v1
```

Format:
- Request: JSON.
- Response: JSON.
- Encoding: UTF-8.

## 1. Standard Error Response

```json
{
  "error": {
    "code": "SESSION_EXPIRED",
    "message": "Sesi konsultasi telah berakhir."
  },
  "requestId": "random-request-id"
}
```

## 2. Create Session

POST `/sessions`

Response:

```json
{
  "session": {
    "status": "active",
    "expiresAt": "2026-12-03T08:00:00.000Z"
  },
  "consultationStage": "opening",
  "openingMessage": "Selamat datang di Temara. Kamu bisa mulai dengan menceritakan apa yang sedang kamu rasakan."
}
```

Session credential harus diberikan melalui cookie HttpOnly yang aman, bukan dibuka sebagai identifier publik dalam URL.

## 3. Get Session

GET `/sessions/current`

Response:

```json
{
  "status": "active",
  "consultationStage": "opening",
  "expiresAt": "2026-12-03T08:00:00.000Z"
}
```

## 4. Delete Session

DELETE `/sessions/current`

Response:

```json
{
  "success": true
}
```

Penghapusan hanya menjamin penghapusan data yang dikelola Temara, bukan otomatis penghapusan data pada provider AI.

## 5. Send Consultation Message

POST `/consultations/messages`

Request:

```json
{
  "message": "Saya merasa cemas akhir-akhir ini.",
  "locale": "id-ID"
}
```

Response:

```json
{
  "message": "Terima kasih sudah bercerita. Boleh saya tahu apa yang paling terasa mengganggu akhir-akhir ini?",
  "consultation": {
    "stage": "understanding",
    "nextAction": "ask_follow_up",
    "isComplete": false
  },
  "safety": {
    "status": "normal"
  }
}
```

## 6. Continue Consultation

POST `/consultations/continue`

Request:

```json
{
  "intent": "continue"
}
```

Response:

```json
{
  "consultation": {
    "stage": "exploration",
    "nextAction": "ask_follow_up",
    "isComplete": false
  }
}
```

Endpoint ini tidak boleh digunakan untuk memaksa perpindahan tahap yang belum sesuai.

## 7. Create Action Plan

POST `/action-plans`

Request:

```json
{
  "intent": "generate"
}
```

Server mengambil konteks sesi aktif.

Jangan menerima ringkasan percakapan arbitrer dari browser sebagai sumber utama Action Plan.

Response:

```json
{
  "actionPlan": {
    "title": "Rencana Langkah Awal",
    "summary": "Ringkasan netral situasi pengguna.",
    "possibleFactors": [],
    "strengths": [],
    "actions": [
      {
        "title": "Mencatat hal yang mengganggu pikiran",
        "description": "Luangkan beberapa menit untuk menuliskan pikiran dan perasaan."
      }
    ],
    "selfCare": [],
    "reflectionQuestions": [],
    "professionalSupport": null,
    "disclaimer": "Ini bukan diagnosis atau pengganti bantuan profesional."
  }
}
```

## 8. Education

GET `/education`

Response:

```json
{
  "items": [
    {
      "id": "emotional-awareness",
      "title": "Memahami Emosi",
      "summary": "Mengenali dan memahami emosi.",
      "slug": "memahami-emosi"
    }
  ]
}
```

GET `/education/:slug`

Konten dapat disajikan dari sumber statis atau CMS yang disetujui.

## 9. Health

GET `/health`

Response:

```json
{
  "status": "ok",
  "services": {
    "application": "ok",
    "sessionStore": "ok",
    "aiProvider": "degraded"
  }
}
```

Jangan memasukkan informasi rahasia ke endpoint publik.

## 10. Zod Validation

```ts
import { z } from "zod";

export const sendMessageSchema = z.object({
  message: z.string()
    .trim()
    .min(1)
    .max(4000),

  locale: z.string()
    .max(20)
    .default("id-ID"),
});

export type SendMessageInput =
  z.infer<typeof sendMessageSchema>;
```

## 11. Route Handler Example

```ts
import { NextRequest, NextResponse } from "next/server";
import { sendMessageSchema } from "@/lib/validation/message";
import { consultationService } from "@/modules/consultation/service";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = sendMessageSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_REQUEST",
            message: "Format pesan tidak valid."
          }
        },
        { status: 400 }
      );
    }

    const result = await consultationService.sendMessage({
      sessionCredential: request.cookies.get("temara_session")?.value,
      message: parsed.data.message,
      locale: parsed.data.locale
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "Terjadi kesalahan. Silakan coba kembali."
        }
      },
      { status: 500 }
    );
  }
}
```

Catatan:
- `consultationService` harus memverifikasi session.
- Tambahkan rate limiting.
- Tambahkan timeout.
- Jangan log isi pesan.
- Jangan mengembalikan detail error internal.
