# LOCAL_AI_ARCHITECTURE.md

Status: proof-of-concept architecture. Not production-enabled.

## 1. Components

```
app/consultation/page.tsx
  └─ <LocalAIPanel />                    (client component)
        ├─ <AIConsentModal />            consent gate before download
        └─ Web Worker: /ai-worker.js     inference off the UI thread
              └─ @huggingface/transformers (from jsDelivr)
                    └─ Qwen2.5-0.5B-Instruct (q4f16, from Hugging Face)
```

Files:

- `public/ai-worker.js` — worker: loads the library + model, runs generation,
  reports progress/errors, handles `dispose`.
- `components/LocalAIPanel.tsx` — feature detection, worker lifecycle, consent,
  progress UI, test prompt, cancel/reset.
- `components/AIConsentModal.tsx` — accessible consent dialog.
- `app/consultation/page.tsx` — renders the panel; existing consultation logic
  is untouched.

## 2. Data flow

```
User presses "Coba AI lokal"
        │
        ▼
Consent modal (model name, ~480 MB, WebGPU status)
        │  confirm
        ▼
new Worker("/ai-worker.js", { type: "module" })
        │  { type: "init", device }
        ▼
Worker: dynamic import(transformers from jsDelivr)
        │
        ▼
Worker: pipeline("text-generation", Qwen2.5-0.5B-Instruct, { dtype:"q4f16" })
        │  progress → postMessage({type:"progress"})
        ▼
postMessage({ type: "ready" })
        │
        ▼
User submits a test prompt
        │  { type: "generate", prompt, system, device }
        ▼
Worker generates on-device → postMessage({ type: "result", content })
        │
        ▼
Panel renders the reply in the tab
```

Cancel/reset terminates the worker; the model is released from memory.

## 3. Privacy boundary

- The worker never posts conversation text anywhere except back to the page.
- There is no fetch of a Temara inference endpoint for local AI.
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
| HTTP cache / Cache Storage | downloaded model files (browser-managed) | browser settings / clearing site data |
| Temara session | existing cookie + server store | existing session controls |

## 6. Failure states

1. No Worker → unavailable message, no external call.
2. Consent declined → nothing downloads.
3. Download/init error → error shown, worker discarded, retry available.
4. Generation error → error shown, status returns to a recoverable state.
5. User cancel → worker terminated, model released.
6. Production CSP → allow-lists jsDelivr and Hugging Face hosts, so the download
   works in production. `script-src` keeps `'unsafe-inline'` for the reasons in
   `LOCAL_AI_FEASIBILITY.md` §7.

## 7. Integration invariants

- Existing consultation flow, safety review, action-plan gate, CSP, and routing
  are unchanged.
- The panel is additive and can be removed without touching server code.
- `npm run typecheck`, `npm run lint`, `npm run build`, and the 361-test suite
  remain green with the panel present.
