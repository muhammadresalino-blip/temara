# LOCAL_AI_FEASIBILITY.md

Status: proof-of-concept, not production. Last verified: 2026-12-06.

## 1. Objective

Run a language model **on the visitor's device** for Temara, with no VPS, no
dedicated inference server, and no external commercial inference API.

Hard constraints from the brief:

- No OpenAI / Gemini / Claude / cloud inference.
- No automatic cloud fallback.
- No conversation text sent to an inference server.
- Model download must be explicit and user-initiated.

## 2. Technologies evaluated

| Technology | Verdict for Temara | Notes |
| --- | --- | --- |
| **Transformers.js** (`@huggingface/transformers`) | **Selected** | Mature, MIT/Apache-2.0 ecosystem, ONNX Runtime Web (WebAssembly), runs in a Web Worker. |
| **WebLLM** | Not selected | Needs WebGPU; browser/device coverage still narrow; Indonesian quality unverified. |
| **Raw WebGPU** | Optional accelerator | Used opportunistically by Transformers.js when `navigator.gpu` exists; not required. |

## 3. Feasibility verdict

**Conditionally feasible.** A small instruction-tuned model (≈0.5B parameters,
4-bit quantised) can run in a Web Worker using WebAssembly. On devices without
WebGPU this is slow but functional for short turns. Large models (≥2B) are not
feasible on low-end mobile.

What is feasible in this PoC:

- Feature detection (Worker, WebGPU).
- Explicit consent before download.
- Visible download/initialisation progress.
- Inference inside a Web Worker.
- Cancel, reset, and a safe "unavailable" state.
- No external inference calls.

What is **not** claimed:

- Clinical-grade quality.
- Smooth performance on every Android/iOS device.
- Production readiness. Real-device testing is still required.

## 4. Network requests (complete list)

| # | Request | Destination | Data sent | When |
| --- | --- | --- | --- | --- |
| 1 | Transformers.js library bundle | `https://cdn.jsdelivr.net` | none | first use, after consent |
| 2 | ONNX Runtime WebAssembly files | same CDN, as configured by the library | none | first use |
| 3 | Model weights + tokenizer/config | `https://huggingface.co` and its CDN | none (download only) | first use, after consent |
| 4 | Temara application APIs | same origin (`/api/v1/...`) | existing consultation payloads | unchanged |

There is **no** request that contains conversation text for inference. Requests
1–3 transfer code/model files only.

## 5. Storage behaviour

- The model runs in the worker's memory; terminating the worker frees it.
- The browser may cache downloaded model files through the HTTP cache / Cache
  Storage. This is controlled by the browser and the "Hapus sesi AI lokal"
  button, which stops the worker and clears the panel state in the tab.
- Temara's server session storage is unchanged (cookie + in-memory/Redis store).

## 6. Failure handling

| Situation | Behaviour |
| --- | --- |
| `Worker` unavailable | Panel shows "AI lokal tidak tersedia" and links back to education content. No external fallback. |
| Download/init error | Error is shown; the worker is discarded; user can retry or clear. |
| User cancels | Worker is terminated; model is released from memory. |
| Unsupported device | Same safe unavailable state; existing features keep working. |

## 7. Production CSP note

`next.config.ts` sets `connect-src 'self'` and `script-src 'self'` in
production. Those directives **block** jsDelivr and Hugging Face, so the local
AI panel cannot download in a production CSP context. This PoC therefore runs
under `npm run dev` (CSP is development-disabled). Before enabling it in
production, add exactly these origins to the policy and re-review the policy:

- `script-src`: `https://cdn.jsdelivr.net`
- `connect-src`: `https://cdn.jsdelivr.net https://huggingface.co https://*.hf.co`

This is intentionally left to a reviewed change; production configuration was
not modified by this PoC.
