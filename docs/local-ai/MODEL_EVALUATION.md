# MODEL_EVALUATION.md

Status: PoC selection with real browser measurements. Last verified: 2026-12-06.

## 1. Selected model

| Field | Value |
| --- | --- |
| Repository | `onnx-community/Qwen2.5-0.5B-Instruct` |
| Family | Qwen2.5 Instruct |
| Parameters | 0.5B |
| Runtime format | ONNX |
| Quantisation used | **`q4`** (4-bit weights, FP32 accumulation) |
| Model file | `onnx/model_q4.onnx` |
| Model file size | **749.7 MB** |
| License | **Apache-2.0** (Qwen2.5-0.5B base; ONNX conversion by `onnx-community`) |
| Library license | **Apache-2.0** (`@huggingface/transformers`) |
| Tokenizer/config | `tokenizer.json` (6.9 MB), `vocab.json` (2.7 MB), `merges.txt` (1.6 MB), small JSON configs |
| Approx. first-load download | **≈ 770 MB** |
| Library | `@huggingface/transformers@3.8.1` (loaded from jsDelivr) |

> Model and library licenses were confirmed through the Hugging Face and GitHub
> APIs on 2026-12-12. `/labs` shows the attribution and is marked `noindex`.

> The UI rounds this to **± 750 MB** for the model and uses that number in the
> consent dialog. The measured first load (download + initialisation) is
> documented in `POC_IMPLEMENTATION_REPORT.md`.

## 2. Why `q4` instead of `q4f16`

`q4f16` is smaller (460.6 MB) and was the initial choice. Real testing in this
repository showed that on the test machine's WebGPU adapter it produced
incoherent, repetitive output (mixed Indonesian/English fragments). Switching to
`q4` produced coherent Indonesian with the same prompt, at the cost of a larger
download (~750 MB vs ~480 MB).

This is a known class of problem, not specific to Temara:

- `q4f16` WebGPU output can be garbled on some integrated Intel/AMD GPUs;
  "q4 FP32" is the common workaround.
- Community reports for Transformers.js 3.8.1 note Qwen2.5-0.5B running
  stably with `dtype: "q4"` on WebGPU.

The PoC therefore uses `q4`. If a future device matrix shows `q4f16` is stable
on the target devices, it can be reconsidered for the smaller download.

## 3. Candidates checked (ONNX availability verified via Hugging Face API)

| Model | ONNX `q4`/`q4f16` present | Notes |
| --- | --- | --- |
| `onnx-community/Qwen2.5-0.5B-Instruct` | Yes (`model_q4.onnx` 749.7 MB, `model_q4f16.onnx` 460.6 MB) | **Selected.** Small, instruction-tuned, multilingual. |
| `Xenova/Qwen1.5-0.5B-Chat` | Yes | Viable fallback; older chat export. |
| `onnx-community/Llama-3.2-1B-Instruct` | Yes (with external `.onnx_data`) | Higher quality, ~2× size; heavier on mobile. |
| `HuggingFaceTB/SmolLM2-360M-Instruct` | Yes | Smaller; lower Indonesian capability. |
| `HuggingFaceTB/SmolLM2-135M-Instruct` | Yes (`model_q4f16.onnx` 112.2 MB) | Used only to validate the pipeline cheaply; output not usable. |

## 4. Why not a larger model

- 1B–3B quantised models need roughly 1–3 GB+ of working memory and are much
  slower on CPU-only phones.
- The brief explicitly warns that not every Android device can run an LLM.
- A 0.5B model keeps the first download under 1 GB and stays within reach of
  mid-range devices.

## 5. Indonesian language quality

Measured once in this environment (desktop Chromium, WebGPU, `q4`, test prompt
"Saya merasa cemas akhir-akhir ini."):

> "Sebagai pendengar pribadi yang kuat, saya akan meminta maaf jika hal itu
> terjadi di kenyaman Anda. Seringkah melihat situasi baiknya juga dapat
> membantu pikiran kita untuk bergerak lebih maju. Apakah ada sesuatu yang bisa
> saya bina agar tidak membuat kesulitan? Mungkin saja seseorang mampir dengan
> tujuan lain, jadilah sebagai pembaca bukunya,"

Assessment:

- Grammatical Indonesian, mostly on-topic, ends with a follow-up question.
- Wording is awkward and not clinically safe; it is **not** a finished
  counselling voice.
- One sample is not a benchmark. Quality must be reviewed with more prompts and
  real reviewers before any production claim.

Safety limits already enforced by the system prompt: no diagnosis, no
prescriptions, no invented phone numbers. Temara's own safety engine remains the
authority; the local model is not trusted for crisis detection.

## 6. Runtime expectations (measured + expected)

| Device class | Result |
| --- | --- |
| This test machine (desktop Chromium, WebGPU) | First load ≈ 189 s (~750 MB). 96-token reply ≈ 140 s (~0.7 tok/s). Coherent `q4` output. |
| Desktop/laptop with a stronger WebGPU GPU | Expected faster; not yet measured. |
| Desktop/laptop, WASM only | Very slow. A 96-token reply did not finish within 300 s in this environment. Not recommended. |
| Recent smartphone | Unmeasured. Expect slow; keep replies short. |
| Low-end/older phone | May be impractical; the safe unavailable/cancel path applies. |

Only the first row was actually measured. Treat the others as expectations.

## 7. License / distribution

- Qwen2.5-0.5B-Instruct: Apache-2.0 (verify the model card before shipping).
- Transformers.js: Apache-2.0.
- ONNX Runtime Web: MIT.

All are permissive and compatible with free distribution.
