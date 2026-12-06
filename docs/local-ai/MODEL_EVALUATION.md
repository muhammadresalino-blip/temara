# MODEL_EVALUATION.md

Status: PoC selection. Verified against the Hugging Face API on 2026-12-06.

## 1. Selected model

| Field | Value |
| --- | --- |
| Repository | `onnx-community/Qwen2.5-0.5B-Instruct` |
| Family | Qwen2.5 Instruct |
| Parameters | 0.5B |
| Runtime format | ONNX |
| Quantisation used | `q4f16` |
| Model file | `onnx/model_q4f16.onnx` |
| Model file size | **460.6 MB** |
| Tokenizer/config | `tokenizer.json` (6.9 MB), `vocab.json` (2.7 MB), `merges.txt` (1.6 MB), small JSON configs |
| Approx. first-load download | **≈ 480 MB** |
| Library | `@huggingface/transformers@3.8.1` (loaded from jsDelivr) |

`q4f16` was chosen over `q4` because the 4-bit float16 export is smaller
(`model_q4.onnx` is 749.7 MB) while keeping acceptable quality for short turns.

## 2. Candidates checked (ONNX availability verified)

| Model | ONNX `q4`/`q4f16` present | Notes |
| --- | --- | --- |
| `onnx-community/Qwen2.5-0.5B-Instruct` | Yes (`model_q4.onnx`, `model_q4f16.onnx`) | **Selected.** Small, instruction-tuned, multilingual. |
| `Xenova/Qwen1.5-0.5B-Chat` | Yes | Viable fallback; older chat export. |
| `onnx-community/Llama-3.2-1B-Instruct` | Yes (with external `.onnx_data`) | Higher quality, ~2× size; heavier on mobile. |
| `HuggingFaceTB/SmolLM2-360M-Instruct` | Yes | Smaller; lower Indonesian capability. |

## 3. Why not a larger model

- 1B–3B quantised models need roughly 1–3 GB+ of working memory and are much
  slower on CPU-only phones.
- The brief explicitly warns that not every Android device can run an LLM.
- A 0.5B model keeps the first download near 480 MB and stays within reach of
  mid-range devices.

## 4. Indonesian language quality

This PoC does **not** claim benchmarked Indonesian quality. Qwen2.5 is
multilingual and produces usable short Indonesian replies, but the following
must still be validated on real devices before any production decision:

- Greeting and empathy phrasing.
- Instruction following for "one short question".
- Tendency to hallucinate advice or hotline numbers (the system prompt forbids
  diagnosis, prescriptions, and invented phone numbers).
- Safety behaviour on crisis language (Temara's own safety engine remains the
  authority; the model is not trusted for crisis detection).

## 5. Runtime expectations (to be measured)

| Device class | Expected behaviour |
| --- | --- |
| Desktop/laptop with WebGPU | Fastest; seconds per short reply. |
| Desktop/laptop, WASM only | Usable but slow; tens of seconds for ~150 tokens. |
| Recent smartphone | Works but slow; short replies recommended. |
| Low-end/older phone | May be impractical; the safe unavailable/cancel path applies. |

No on-device timing was measured in the build environment used to write this
PoC (no GPU/browser automation). Treat the table above as expectations, not
results.

## 6. License / distribution

- Qwen2.5-0.5B-Instruct: Apache-2.0 (verify the model card before shipping).
- Transformers.js: Apache-2.0.
- ONNX Runtime Web: MIT.

All are permissive and compatible with free distribution.
