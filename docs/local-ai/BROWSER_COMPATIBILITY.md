# BROWSER_COMPATIBILITY.md

Status: implementation-level compatibility. Real-device matrix still required.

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

## 3. Real-device test matrix (to be filled after testing)

| Device | OS | Browser | Worker | WebGPU | Load time | Reply time | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| _pending_ | | | | | | | |

The brief requires not assuming every Android device can run an LLM. Fill this
table on the actual target devices before selecting a production model.

## 4. Safe failure behaviour

- No Worker → explicit unavailable message, no external AI call.
- Worker error / model download failure → visible error, worker discarded.
- Slow device → user can press "Batalkan"/"Hentikan"; worker terminates and
  memory is released.
- "Hapus sesi AI lokal" → terminates worker, clears response and prompt.

## 5. Accessibility checks

The existing consultation page test runs axe-core against the real page with
the panel mounted. The full suite (361 tests, 23 files) passes, including the
axe "no serious/critical violations" check. The consent dialog uses
`role="dialog"`, `aria-modal`, labelled title/description, Escape to close, and
focus moved to the confirm button.
