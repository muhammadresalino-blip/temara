# POC_IMPLEMENTATION_REPORT.md

Status: PoC implemented at `/labs`, tested in a real browser, and building. Mobile not yet measured.

## 1. Files created

| File | Purpose |
| --- | --- |
| `public/ai-worker.js` | Web Worker: loads Transformers.js + model, runs generation, reports progress/errors, disposes. |
| `components/AIConsentModal.tsx` | Accessible consent dialog shown before any download. |
| `components/LocalAIPanel.tsx` | Feature detection, worker lifecycle, progress, test prompt, cancel/reset, safe unavailable state. |
| `lib/local-ai-knowledge.ts` | Client-safe article matching, local crisis gate, and system-prompt builder. |
| `lib/local-device-preflight.ts` | Storage/RAM/WebGPU/network probe and model-cache cleanup helpers. |
| `modules/knowledge/local-ai-context.ts` | Server-only builder for static education excerpts passed to the panel. |
| `app/labs/page.tsx` | Experiment page: panel, context source list, scope note, back link. |
| `docs/local-ai/LOCAL_AI_FEASIBILITY.md` | Feasibility analysis. |
| `docs/local-ai/MODEL_EVALUATION.md` | Model selection and verified sizes. |
| `docs/local-ai/BROWSER_COMPATIBILITY.md` | Compatibility approach and test matrix stub. |
| `docs/local-ai/LOCAL_AI_ARCHITECTURE.md` | Architecture, data flow, privacy. |
| `docs/local-ai/POC_IMPLEMENTATION_REPORT.md` | This report. |
| `docs/local-ai/FINAL_REPORT.md` | Executive summary linking all deliverables. |

## 2. Files modified

| File | Change |
| --- | --- |
| `app/consultation/page.tsx` | Removed the panel; added a link to `/labs`. Consultation logic untouched. |
| `eslint.config.mjs` | Ignores `public/**` (standalone browser worker with worker globals). |

## 3. Model

- Name: `onnx-community/Qwen2.5-0.5B-Instruct`
- Format: ONNX, `q4` (4-bit weights, FP32 accumulation)
- File: `onnx/model_q4.onnx` — 749.7 MB (verified via Hugging Face API)
- Approx. first-load download: ≈770 MB including tokenizer/config
- UI label: **± 750 MB**
- Library: `@huggingface/transformers@3.8.1` (pinned, jsDelivr)

Why `q4` and not `q4f16`: during real browser testing, `q4f16` produced
incoherent, repetitive text on this machine's WebGPU adapter. `q4` produced
coherent Indonesian. This matches known `q4f16` WebGPU issues on some GPUs. See
`MODEL_EVALUATION.md` §2.

## 4. Verification performed in this environment

### Code checks

| Check | Command | Result |
| --- | --- | --- |
| Types | `npm run typecheck` | Pass |
| Lint | `npm run lint` | Pass |
| Build | `npm run build` | Pass — 23 routes generated |
| Tests | `npx vitest run` | **478/478 pass, 34 files** |

Included in those tests: the real consultation page render plus axe-core
serious/critical check, unit tests for the knowledge matcher/crisis gate, a
render check for `/labs` (including that `/consultation` no longer embeds the
panel), preflight/storage-warning unit tests, cache-clearing tests, consent
dialog focus-trap tests, and a fake-worker integration test proving the selected
article reaches the system prompt while risky messages never reach the model.

### Real browser run (Chromium in the OpenCode desktop app, WebGPU)

The PoC was exercised end-to-end against `npm run dev`:

| Step | Result |
| --- | --- |
| Panel renders on `/labs` | Pass; shows model, size, WebGPU status |
| Consent dialog | Opens, focuses the confirm button, Escape/cancel work |
| Download progress | Advances (0% → 100%) in the worker |
| Model load (`q4`) | Ready after **≈189 s** (~750 MB first download + init) |
| Inference | Coherent Indonesian reply in **≈140 s** for 96 tokens (~0.7 tok/s) |
| Cancel | Terminates worker, shows "Proses dihentikan…" |
| Reset | Terminates worker, clears prompt and response |
| Console | No application errors; only ONNX Runtime informational warnings |

After this browser run, the consent dialog gained storage/RAM/WebGPU preflight
warnings, a focus trap, and focus restoration; the panel gained a Cache Storage
cleanup button. Those additions are covered by jsdom tests, not by a second
750 MB download.

Pipeline-only check: `SmolLM2-135M-Instruct` (`q4f16`, 112 MB) was also run to
validate download → worker → generation quickly. Its output was not usable,
which is expected for a 135M model and is why it is not the selected model.

## 5. Verification NOT performed (honest gaps)

- No mobile/real-device matrix (Android/iOS) yet.
- No peak-memory measurement.
- No benchmark of Indonesian output quality across prompts/reviewers.
- WASM-only path was attempted and was too slow to complete a 96-token reply
  within 300 s in this environment.
- Production CSP was checked with a production build + `next start`, but the
  full PoC inference was run under `npm run dev`.

These are required before any production decision.

## 6. Known issues / risks

1. **Script CSP still allows `'unsafe-inline'`.** A nonce is incompatible with
   the project's PPR / Cache Components setup, and static pages emit essential
   inline RSC bootstrap scripts. SRI is enabled for external scripts as defense
   in depth. A fully strict script CSP needs a separate decision to move to
   dynamic rendering.
2. **Slow even with WebGPU, and very slow on CPU-only devices.** On the test
   machine a 96-token reply took ≈140 s with WebGPU; WASM did not finish within
   300 s. UI provides cancel, a "slow device" note, and a 96-token cap.
3. **Memory pressure on mobile.** Terminating the worker releases the model; the
   browser may still keep downloaded files in cache.
4. **Indonesian quality unproven.** The system prompt forbids diagnosis,
   prescriptions, and invented hotline numbers; risky messages are blocked by a
   local crisis gate before inference; Temara's safety engine remains the
   authority.
5. **Local AI external origins are allow-listed in production CSP.** Only
   jsDelivr and Hugging Face hosts were added; no conversation data is sent to
   them.
6. **Education context is short.** At most one article excerpt is added to the
   prompt, and `mencari-bantuan` is excluded until its numbers are verified.

## 7. How to try it (development)

```bash
npm run dev
# open http://localhost:3000/labs
# click "Coba AI lokal" → consent → wait for download → send a test prompt
```

No API key is required. The only network use is the pinned library and the model
files, both after explicit consent.

## 8. Next steps

1. Run the compatibility matrix on real desktop and mobile devices; fill
   `BROWSER_COMPATIBILITY.md`.
2. Measure peak memory and repeat timing on at least one mid-range Android
   device and one iPhone.
3. Evaluate Indonesian replies and crisis handling with a small reviewer group.
4. Decide whether to keep `q4` (~750 MB) or test `q4f16` on the target devices
   for the smaller download.
5. If the PoC is accepted, prepare a proper model hosting/caching strategy.
6. Keep `AI_PROVIDER=saya-sendiri` or `mock` as the default; local AI stays
   opt-in.
