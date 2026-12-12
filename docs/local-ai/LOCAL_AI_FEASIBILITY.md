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

**Conditionally feasible, demonstrated in a real browser.** A small
instruction-tuned model (≈0.5B parameters, 4-bit quantised) runs in a Web Worker.
WebGPU is strongly preferred; in this environment the WASM-only path was too slow
to complete a short reply. Large models (≥2B) are not feasible on low-end mobile.

Measured in this environment (desktop Chromium, WebGPU, `q4`): first load ≈189 s
(~750 MB), a 96-token reply ≈140 s, coherent Indonesian output. Mobile and
WASM-only performance are still unmeasured or impractical.

`q4f16` (the smaller 4-bit variant) was rejected after it produced incoherent
output on this machine's WebGPU adapter; `q4` fixed it at a larger download. See
`MODEL_EVALUATION.md` §2.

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
  Storage. The panel can delete app-managed model caches from Cache Storage
  ("Hapus cache model"); it never touches unrelated caches. The HTTP cache for
  the pinned library script remains under browser control.
- Before downloading, the consent dialog asks the browser for free storage,
  reported RAM, WebGPU adapter availability, and network hints. Unknown values
  are shown as unknown and do not block consent; a clear storage shortfall does.
- Temara's server session storage is unchanged (cookie + in-memory/Redis store).

## 6. Failure handling

| Situation | Behaviour |
| --- | --- |
| `Worker` unavailable | Panel shows "AI lokal tidak tersedia" and links back to education content. No external fallback. |
| Download/init error | Error is shown; the worker is discarded; user can retry or clear. |
| User cancels | Worker is terminated; model is released from memory. |
| Unsupported device | Same safe unavailable state; existing features keep working. |

## 7. Production CSP

`next.config.ts` now allow-lists exactly what the local AI needs, in production
only:

- `script-src`: adds `'wasm-unsafe-eval'` and `https://cdn.jsdelivr.net`.
- `connect-src`: adds `https://cdn.jsdelivr.net https://huggingface.co
  https://*.huggingface.co https://*.hf.co`.
- `worker-src`: `'self' blob:` (the runtime may spawn blob workers).

`style-src` keeps `'unsafe-inline'` because components use inline style
attributes (e.g. the progress bar).

`script-src` also keeps `'unsafe-inline'`. This is deliberate: statically
rendered App Router pages emit essential inline bootstrap scripts
(`self.__next_f.push(...)`), and nonces require dynamic rendering, which is
incompatible with the project's PPR / Cache Components setup. Experimental SRI
(`experimental.sri`, sha256) is enabled so external script files still carry
integrity hashes. A fully strict script CSP would require disabling PPR / Cache
Components and moving all pages to dynamic rendering — a separate architectural
decision.

Verified against a production build: `/labs` and `/consultation` return HTTP 200
with the CSP header above, 6 external scripts carry `integrity` attributes, and
`/ai-worker.js` is served as `application/javascript`.
