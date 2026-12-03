# OpenCode Implementation Instructions
# Temara

## 1. Role

You are a senior full-stack engineer responsible for implementing Temara.

Follow the project documentation:
- README.md
- PRD.md
- Security.md
- Architecture.md
- API.md
- Business_Flow.md
- Design.md
- Agend.md

Treat these documents as the project specification.

## 2. First Task: Inspect Existing Codebase

Before writing code:
1. Inspect package.json.
2. Inspect the existing folder structure.
3. Identify framework and runtime.
4. Identify current dependencies.
5. Identify existing UI components.
6. Identify existing API routes.
7. Identify existing tests.
8. Identify configuration and environment variables.

Do not replace an existing working stack without a clear reason.

## 3. Implementation Rules

- Use TypeScript.
- Prefer strict typing.
- Use reusable modules.
- Validate API input and output.
- Keep provider implementation separate.
- Keep secrets on the backend.
- Do not store permanent conversation history.
- Do not invent product features.
- Do not create unapproved monetization.
- Do not add login or registration.
- Do not add diagnosis or medication prescription.

## 4. Required Core Modules

Implement:

```text
modules/
├── session/
├── consultation/
├── guided-flow/
├── safety/
├── action-plan/
└── education/

ai/
├── contracts/
├── providers/
├── registry/
└── orchestrator/
```

## 5. AI Provider Requirements

Implement:

```ts
export interface AIProvider {
  readonly name: string;

  generateResponse(
    request: AIRequest
  ): Promise<AIResponse>;

  healthCheck(): Promise<boolean>;
}
```

Requirements:
- Provider adapters must normalize output.
- Provider-specific SDK must not leak into business logic.
- API keys must remain backend-only.
- Provider selection must use server-side configuration.
- No unapproved paid fallback.
- No blind retries.
- Provide mock provider for local development and tests.

## 6. Guided Consultation

Implement stages:

```ts
export type ConsultationStage =
  | "opening"
  | "understanding"
  | "exploration"
  | "reflection"
  | "recommendation"
  | "action_plan"
  | "closing";
```

The consultation must be adaptive.

Do not force every stage.

Do not repeatedly ask questions already answered.

Allow user corrections.

Ask one relevant follow-up question at a time.

## 7. Safety Requirements

Implement Safety Engine before normal response generation.

Rules:
- Never diagnose.
- Never prescribe medication.
- Never provide harmful instructions.
- Crisis flow overrides ordinary consultation.
- Prioritize immediate safety.
- Encourage appropriate human support.
- Do not invent emergency hotline numbers.

## 8. Session Requirements

Configuration:

```env
SESSION_IDLE_TTL_SECONDS=1800
SESSION_MAX_TTL_SECONDS=7200
```

Requirements:
- Anonymous session.
- Cryptographically random session credential.
- HttpOnly cookie.
- Secure cookie in production.
- Idle expiry.
- Absolute expiry.
- Temporary storage.
- No permanent conversation history.

## 9. Action Plan Requirements

Action Plan must include:
- Neutral summary.
- Possible factors.
- Strengths and supports.
- Maximum three initial actions.
- Self-care ideas.
- Optional reflection questions.
- Professional support suggestion when appropriate.
- Disclaimer.

User must be able to review, edit, copy, and download.

Do not persist Action Plan permanently on the server.

## 10. Education Requirements

Education must work even if AI provider is unavailable.

Use approved and verifiable content.

Do not fabricate medical claims or references.

## 11. API Requirements

Implement endpoints from API.md.

Every endpoint must:
- Validate input.
- Verify session when required.
- Apply rate limits.
- Return normalized errors.
- Avoid leaking internal information.
- Avoid logging message contents.

## 12. Testing Requirements

Use Vitest or the existing test framework.

Required tests:
- Session creation.
- Session expiration.
- Session deletion.
- Unauthorized session access.
- Guided flow transitions.
- Provider adapter normalization.
- Provider timeout.
- Safety flow.
- Action Plan schema.
- API validation.
- Rate limiting.
- No secret exposure.

## 13. Development Workflow

Follow this order:

1. Inspect codebase.
2. Create implementation plan.
3. Set up shared types.
4. Implement temporary session storage.
5. Implement session service.
6. Implement API validation.
7. Implement provider interface.
8. Implement mock provider.
9. Implement provider registry.
10. Implement Guided Consultation Engine.
11. Implement Safety Engine.
12. Implement Action Plan Engine.
13. Implement education module.
14. Implement UI components.
15. Connect frontend and backend.
16. Add tests.
17. Run typecheck.
18. Run lint.
19. Run tests.
20. Document deployment.

## 14. Before Completing Each Task

Verify:
- No TypeScript errors.
- No lint errors.
- Tests pass.
- No secrets in frontend.
- No permanent conversation storage.
- Session TTL works.
- Crisis flow takes priority.
- Existing functionality is not broken.

## 15. OpenCode Behavior

Do not implement everything in one uncontrolled operation.

Work in small milestones.

Before changing architecture:
- Explain the reason.
- Identify affected modules.
- Check consistency with documentation.

If a requirement is ambiguous:
- Do not invent a feature.
- State the ambiguity.
- Choose the safest minimal implementation only when appropriate.

After each milestone, report:
- Files created or changed.
- Implemented functionality.
- Tests performed.
- Known limitations.
- Next milestone.

## 16. Definition of Done

The implementation is complete only when:
- Core flows work.
- API contracts match API.md.
- Security requirements are tested.
- AI provider can be changed without rewriting business logic.
- Education works independently of AI.
- Action Plan is usable.
- Session expiration works.
- Crisis flow is implemented and tested.
- Documentation matches the actual codebase.
