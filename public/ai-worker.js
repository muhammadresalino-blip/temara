/* global self */
/**
 * Temara — browser-local AI worker (proof of concept).
 *
 * Everything in this file executes on the visitor's device. It never sends
 * conversation text to any server.
 *
 * Network requests made from this worker (documented in LOCAL_AI_ARCHITECTURE.md):
 *   1. Pinned Transformers.js bundle from jsDelivr (library code only).
 *   2. Model weights + tokenizer from the Hugging Face Hub (once, user-initiated).
 *
 * The model runs through WebAssembly (ONNX Runtime Web) and optionally WebGPU
 * when the page tells us the device supports it.
 */

const TRANSFORMERS_URL =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";
const MODEL_ID = "onnx-community/Qwen2.5-0.5B-Instruct";
const MODEL_DTYPE = "q4";

let generatorPromise = null;
let generator = null;

function reply(message) {
  self.postMessage(message);
}

async function getGenerator(device, onProgress) {
  if (generator) return generator;
  if (!generatorPromise) {
    generatorPromise = (async () => {
      const { pipeline, env } = await import(TRANSFORMERS_URL);
      // Models are always fetched from the Hub, never from the local filesystem.
      if (env && typeof env === "object") {
        env.allowLocalModels = false;
      }
      const options = {
        dtype: MODEL_DTYPE,
        progress_callback: onProgress,
      };
      // Only override the device for WebGPU; the default is WebAssembly.
      if (device === "webgpu") {
        options.device = "webgpu";
      }
      return pipeline("text-generation", MODEL_ID, options);
    })();
  }
  try {
    generator = await generatorPromise;
  } catch (error) {
    // Allow a later retry after a transient download/init failure.
    generatorPromise = null;
    throw error;
  }
  return generator;
}

/** Normalise the many shapes transformers.js can return for chat models. */
function extractText(output) {
  const first = Array.isArray(output) ? output[0] : output;
  if (!first) return "";

  let text = first.generated_text;

  if (Array.isArray(text)) {
    const last = text[text.length - 1];
    text = typeof last === "string" ? last : last && last.content;
  }
  if (text && typeof text === "object" && !Array.isArray(text)) {
    text = text.content;
  }
  if (typeof text !== "string") return "";
  return text.trim();
}

self.addEventListener("message", async (event) => {
  const data = event.data || {};

  if (data.type === "init") {
    try {
      reply({ type: "status", status: "loading" });
      const device = data.device === "webgpu" ? "webgpu" : "wasm";
      await getGenerator(device, (payload) => {
        reply({ type: "progress", payload });
      });
      reply({ type: "ready", model: MODEL_ID, dtype: MODEL_DTYPE, device });
    } catch (error) {
      reply({
        type: "error",
        message: String((error && error.message) || error),
      });
    }
    return;
  }

  if (data.type === "generate") {
    try {
      const device = data.device === "webgpu" ? "webgpu" : "wasm";
      const gen = await getGenerator(device, () => {});
      reply({ type: "status", status: "generating" });

      const prompt = String(data.prompt || "");
      const system = String(data.system || "");
      const messages = [];
      if (system) messages.push({ role: "system", content: system });
      messages.push({ role: "user", content: prompt });

      const output = await gen(messages, {
        max_new_tokens: Math.min(Number(data.maxNewTokens) || 128, 256),
        temperature: 0.5,
        top_p: 0.9,
        repetition_penalty: 1.15,
        no_repeat_ngram_size: 4,
        do_sample: true,
        return_full_text: false,
      });

      reply({ type: "result", content: extractText(output) });
    } catch (error) {
      reply({
        type: "error",
        message: String((error && error.message) || error),
      });
    }
    return;
  }

  if (data.type === "dispose") {
    generator = null;
    generatorPromise = null;
    reply({ type: "disposed" });
  }
});
