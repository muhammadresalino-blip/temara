# POC_IMPLEMENTATION_REPORT.md

Status: PoC implemented and building. Real-device inference not yet measured.

## 1. Files created

| File | Purpose |
| --- | --- |
| `public/ai-worker.js` | Web Worker: loads Transformers.js + model, runs generation, reports progress/errors, disposes. |
| `components/AIConsentModal.tsx` | Accessible consent dialog shown before any download. |
| `components/LocalAIPanel.tsx` | Feature detection, worker lifecycle, progress, test prompt, cancel/reset, safe unavailable state. |
| `docs/local-ai/LOCAL_AI_FEASIBILITY.md` | Feasibility analysis. |
| `docs/local-ai/MODEL_EVALUATION.md` | Model selection and verified sizes. |
| `docs/local-ai/BROWSER_COMPATIBILITY.md` | Compatibility approach and test matrix stub. |
| `docs/local-ai/LOCAL_AI_ARCHITECTURE.md` | Architecture, data flow, privacy. |
| `docs/local-ai/POC_IMPLEMENTATION_REPORT.md` | This report. |

## 2. Files modified

| File | Change |
| --- | --- |
| `app/consultation/page.tsx` | Imports and renders `<LocalAIPanel />` after the page intro. Existing logic untouched. |
| `eslint.config.mjs` | Ignores `public/**` (standalone browser worker with worker globals). |

## 3. Model

- Name: `onnx-community/Qwen2.5-0.5B-Instruct`
- Format: ONNX, `q4f16`
- File: `onnx/model_q4f16.onnx` — 460.6 MB (verified via Hugging Face API)
- Approx. first-load download: ≈480 MB including tokenizer/config
- Library: `@huggingface/transformers@3.8.1` (pinned, jsDelivr)

## 4. Verification performed in this environment

| Check | Command | Result |
| --- | --- | --- |
| Types | `npm run typecheck` | Pass |
| Lint | `npm run lint` | Pass (one pre-existing warning in `ai/providers/saya-sendiri.ts`) |
| Build | `npm run build` | Pass — 23 routes generated |
| Tests | `npx vitest run` | **361/361 pass, 23 files** |

Included in those tests: the real consultation page render plus axe-core
serious/critical check, now with the local AI panel mounted.

## 5. Verification NOT performed (honest gaps)

- No real-device inference run (no browser/GPU automation in this environment).
- No measured download time, tokens/sec, or peak memory.
- No benchmark of Indonesian output quality.
- No production CSP test (the PoC runs under `npm run dev`).

These are required before any production decision.

## 6. Known issues / risks

1. **Script CSP still allows `'unsafe-inline'`.** A nonce is incompatible with
   the project's PPR / Cache Components setup, and static pages emit essential
   inline RSC bootstrap scripts. SRI is enabled for external scripts as defense
   in depth. A fully strict script CSP needs a separate decision to move to
   dynamic rendering.
2. **Slow on CPU-only devices.** WebAssembly generation can take tens of
   seconds. UI provides cancel and a "slow device" note.
3. **Memory pressure on mobile.** Terminating the worker releases the model; the
   browser may still keep downloaded files in cache.
4. **Indonesian quality unproven.** System prompt forbids diagnosis,
   prescriptions, and invented hotline numbers; Temara's safety engine remains
   the authority.
5. **Local AI external origins are allow-listed in production CSP.** Only
   jsDelivr and Hugging Face hosts were added; no conversation data is sent to
   them.

## 7. How to try it (development)

```bash
npm run dev
# open http://localhost:3000/consultation
# click "Coba AI lokal" → consent → wait for download → send a test prompt
```

No API key is required. The only network use is the pinned library and the model
files, both after explicit consent.

## 8. Next steps

1. Run the compatibility matrix on real desktop and mobile devices; fill
   `BROWSER_COMPATIBILITY.md`.
2. Record download time, tokens/sec, and peak memory.
3. Evaluate Indonesian replies and crisis handling with a small reviewer group.
4. If the PoC is accepted, prepare a reviewed CSP change and a proper model
   hosting/caching strategy.
5. Keep `AI_PROVIDER=saya-sendiri` or `mock` as the default; local AI stays
   opt-in.
