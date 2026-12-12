# LOCAL_AI_ARCHITECTURE.md

Status: proof-of-concept architecture. Not production-enabled.

## 1. Components

```
app/labs/page.tsx                        (server component)
  ├─ getLocalAIKnowledge()               static article excerpts (no user data)
  └─ <LocalAIPanel knowledge={...} />    (client component)
        ├─ <AIConsentModal />            consent gate before download
        └─ Web Worker: /ai-worker.js     inference off the UI thread
              └─ @huggingface/transformers (from jsDelivr)
                    └─ Qwen2.5-0.5B-Instruct (q4, from Hugging Face)
```

Files:

- `public/ai-worker.js` — worker: loads the library + model, runs generation,
  reports progress/errors, handles `dispose`.
- `components/LocalAIPanel.tsx` — feature detection, worker lifecycle, consent,
  progress UI, test prompt, cancel/reset.
- `components/AIConsentModal.tsx` — accessible consent dialog.
- `lib/local-ai-knowledge.ts` — client-safe matching, crisis gate, and system
  prompt builder.
- `modules/knowledge/local-ai-context.ts` — server-only builder for the static
  education excerpts.
- `app/labs/page.tsx` — renders the panel. `/consultation` only links to it, so
  the primary flow stays light and never downloads a model implicitly.

## 2. Data flow

```
User presses "Coba AI lokal"
        │
        ▼
Consent modal (model name, ~750 MB, WebGPU status)
        │  confirm
        ▼
new Worker("/ai-worker.js", { type: "module" })
        │  { type: "init", device }
        ▼
Worker: dynamic import(transformers from jsDelivr)
        │
        ▼
Worker: pipeline("text-generation", Qwen2.5-0.5B-Instruct, { dtype:"q4" })
        │  progress → postMessage({type:"progress"})
        ▼
postMessage({ type: "ready" })
        │
        ▼
User submits a test prompt
        │  1. local crisis gate (no risky text reaches the model)
        │  2. local keyword match against bundled article excerpts
        │  3. system prompt = base rules + at most one article excerpt
        │  { type: "generate", prompt, system, device }
        ▼
Worker generates on-device → postMessage({ type: "result", content })
        │
        ▼
Panel renders the reply in the tab, plus a link to the matched article
```

Cancel/reset terminates the worker; the model is released from memory. A separate
"Hapus cache model" action deletes app-managed model caches from Cache Storage;
the browser's own HTTP cache remains under browser control.

## 3. Privacy boundary

- The worker never posts conversation text anywhere except back to the page.
- There is no fetch of a Temara inference endpoint for local AI.
- The education context is static text built on the server from
  `content/education/*.md`; it contains no user data and is sent to the client
  with the page, not requested per message.
- `mencari-bantuan` is excluded from model context until the crisis-resource
  ledger is verified (D2).
- The panel gates risky messages locally before inference, because this panel
  does not pass through the server safety pipeline.
- Temara's existing safety engine and consultation service are not bypassed or
  replaced. The local panel is an isolated PoC, not the consultation backend.
- The local model is **not** trusted as a safety authority.

## 4. Network diagram

```
Browser ── GET (library code) ─────▶ cdn.jsdelivr.net
        ── GET (model files) ──────▶ huggingface.co / *.hf.co
        ── existing app requests ──▶ same-origin /api/v1/*
```

Only code and model files are fetched. No user conversation payloads.

## 5. Storage

| Store | Content | Cleared by |
| --- | --- | --- |
| Worker memory | model + generation state | worker termination / "Hapus sesi AI lokal" |
| Cache Storage (model caches) | model weights downloaded by Transformers.js | "Hapus cache model" (only cache names matching the model library) |
| HTTP cache | pinned library script and other browser-managed files | browser settings / clearing site data |
| Temara session | existing cookie + server store | existing session controls |

## 6. Failure states

1. No Worker → unavailable message, no external call.
2. Consent declined → nothing downloads.
3. Storage below the model size → consent confirm is disabled with an explicit
   message; nothing downloads.
4. Download/init error → error shown, worker discarded, retry available.
5. Generation error → error shown, status returns to a recoverable state.
6. User cancel → worker terminated, model released.
7. Risky message → local crisis gate answers without invoking the model and
   without inventing phone numbers.
8. Production CSP → allow-lists jsDelivr and Hugging Face hosts, so the download
   works in production. `script-src` keeps `'unsafe-inline'` for the reasons in
   `LOCAL_AI_FEASIBILITY.md` §7.

## 7. Integration invariants

- Existing consultation flow, safety review, action-plan gate, CSP, and routing
  are unchanged; `/consultation` only links to `/labs`.
- The panel is additive and can be removed without touching server code.
- `npm run typecheck`, `npm run lint`, `npm run build`, and the test suite remain
  green with the panel present.
