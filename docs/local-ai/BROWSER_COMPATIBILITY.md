# BROWSER_COMPATIBILITY.md

Status: one desktop browser tested end-to-end. Mobile matrix still required.

## 1. What the PoC detects

In `components/LocalAIPanel.tsx`:

- **Web Worker**: `typeof Worker !== "undefined"`.
  Required to run inference off the UI thread. If missing, the panel shows the
  safe "AI lokal tidak tersedia" state.
- **WebGPU**: `"gpu" in navigator`.
  Optional. When present, the worker is asked to use WebGPU; otherwise it falls
  back to WebAssembly.

Detection uses `useSyncExternalStore` so SSR and hydration remain consistent
(server snapshot: unsupported, client snapshot: real capability).

## 2. Expected support (general browser capability)

| Browser | Web Worker | WebGPU | PoC expectation |
| --- | --- | --- | --- |
| Chrome / Edge (recent) | Yes | Yes (most desktop) | Best case; WebGPU when available |
| Firefox (recent) | Yes | Partial / off by default | WASM path |
| Safari 17+ (macOS) | Yes | Limited | WASM path |
| Safari iOS 17+ | Yes | No | WASM path, slow |
| Older browsers | Varies | No | Unsupported or WASM |

This table describes browser capability in general; it is **not** a record of
tests run in this repository.

## 3. Real-device test matrix

| Device | OS | Browser | Worker | WebGPU | Load time | Reply time | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Desktop test machine | Windows | Chromium (OpenCode app) | Yes | Yes | ≈189 s (~750 MB, `q4`) | ≈140 s / 96 tokens | Coherent Indonesian; WASM did not finish within 300 s |
| Android phone | — | — | — | — | — | — | _pending_ |
| iPhone | — | — | — | — | — | — | _pending_ |

The brief requires not assuming every Android device can run an LLM. Fill the
pending rows on the actual target devices before selecting a production model.

### Dtype note

The first desktop run used `q4f16` (460.6 MB) and produced incoherent output on
this WebGPU adapter. Switching to `q4` (749.7 MB) produced coherent output.
`q4f16` gibberish on some integrated GPUs is a known issue; `q4` is the safer
default until the target device matrix proves otherwise.

## 4. Safe failure behaviour

- No Worker → explicit unavailable message, no external AI call.
- Worker error / model download failure → visible error, worker discarded.
- Slow device → user can press "Batalkan"/"Hentikan"; worker terminates and
  memory is released.
- "Hapus sesi AI lokal" → terminates worker, clears response and prompt.
- "Hapus cache model" → deletes model caches from Cache Storage (app-managed
  names only); the browser HTTP cache is left to browser settings.
- Storage below the model size → consent confirm is disabled with an explicit
  message; nothing downloads.

## 5. Accessibility checks

The consultation page test still runs axe-core against the real page. The `/labs`
page has its own render tests, and the full suite (478 tests, 34 files) passes,
including the axe "no serious/critical violations" check. The consent dialog
uses `role="dialog"`, `aria-modal`, labelled title/description, Escape to close,
focus moved to the confirm button, a Tab focus trap, and focus restoration to the
trigger. Device/storage warnings use `role="alert"` and unknown values are
labelled as unknown rather than guessed.
