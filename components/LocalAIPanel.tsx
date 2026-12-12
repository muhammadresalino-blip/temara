"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  buildLocalAISystemPrompt,
  detectLocalCrisis,
  LOCAL_CRISIS_REPLY,
  selectLocalKnowledge,
  type LocalKnowledgeEntry,
} from "@/lib/local-ai-knowledge";
import {
  clearLocalModelCache,
  collectLocalDevicePreflight,
  type LocalDevicePreflight,
} from "@/lib/local-device-preflight";
import { AIConsentModal } from "./AIConsentModal";

/**
 * Proof-of-concept panel for fully local, in-browser inference.
 *
 * Scope: this is deliberately NOT a full consultation flow. It validates that
 * the visitor's device can run a small model locally, with explicit consent,
 * visible download progress, and a clear "unavailable" state.
 *
 * If the device cannot run a worker, the panel never pretends AI is available:
 * it explains the limitation and points back to the existing education content.
 */

const MODEL_LABEL = "Qwen2.5-0.5B-Instruct";
const MODEL_DTYPE = "ONNX q4";
const MODEL_SIZE = "± 750 MB";

// Browser-only values are read through useSyncExternalStore so server rendering
// stays consistent and React does not see a hydration mismatch.
const subscribeNever = () => () => {};

type PanelStatus = "idle" | "loading" | "ready" | "generating" | "error";

type ProgressPayload = {
  status?: string;
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
};

type WorkerMessage =
  | { type: "status"; status: "loading" | "generating" }
  | { type: "progress"; payload?: ProgressPayload }
  | { type: "ready"; model?: string; dtype?: string; device?: string }
  | { type: "result"; content: string }
  | { type: "error"; message: string }
  | { type: "disposed" };

export function LocalAIPanel({
  knowledge = [],
}: {
  /**
   * Ringkasan artikel edukasi dari server. Jika kosong, model tetap berjalan
   * tanpa konteks tambahan. Tidak ada teks pengguna yang ikut dikirim.
   */
  knowledge?: readonly LocalKnowledgeEntry[];
}) {
  const [status, setStatus] = useState<PanelStatus>("idle");
  const [consentOpen, setConsentOpen] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [progressLabel, setProgressLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("Saya merasa cemas akhir-akhir ini.");
  const [response, setResponse] = useState("");
  const [contextUsed, setContextUsed] = useState<LocalKnowledgeEntry | null>(
    null
  );
  const [preflight, setPreflight] = useState<LocalDevicePreflight | null>(null);
  const [preflightStatus, setPreflightStatus] = useState<"checking" | "done">(
    "checking"
  );
  const [activeDevice, setActiveDevice] = useState<"webgpu" | "wasm">("wasm");
  const [cacheBusy, setCacheBusy] = useState(false);

  const workerRef = useRef<Worker | null>(null);
  const preflightRequestRef = useRef(0);

  const hydrated = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false
  );
  const supported = useSyncExternalStore(
    subscribeNever,
    () => typeof Worker !== "undefined",
    () => false
  );
  const webgpu = useSyncExternalStore(
    subscribeNever,
    () => typeof navigator !== "undefined" && "gpu" in navigator,
    () => false
  );
  const cacheSupported = useSyncExternalStore(
    subscribeNever,
    () => typeof caches !== "undefined",
    () => false
  );

  const terminate = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
  }, []);

  // Free the worker (and the loaded model) when the panel unmounts.
  useEffect(() => terminate, [terminate]);

  const handleMessage = useCallback((event: MessageEvent<WorkerMessage>) => {
    const data = event.data;
    if (!data || typeof data !== "object") return;

    switch (data.type) {
      case "status":
        if (data.status === "generating") setStatus("generating");
        break;
      case "progress": {
        const payload = data.payload ?? {};
        let percent: number | null = null;
        if (typeof payload.progress === "number") {
          percent = Math.round(payload.progress);
        } else if (
          typeof payload.loaded === "number" &&
          typeof payload.total === "number" &&
          payload.total > 0
        ) {
          percent = Math.round((payload.loaded / payload.total) * 100);
        }
        if (percent !== null) {
          setProgress(Math.max(0, Math.min(100, percent)));
        }
        if (payload.file) setProgressLabel(String(payload.file));
        break;
      }
      case "ready":
        setProgress(100);
        setProgressLabel("");
        setNotice("Model siap di perangkat ini. Coba kirim satu pesan uji.");
        setStatus("ready");
        break;
      case "result":
        setResponse(String(data.content || "").trim());
        setStatus("ready");
        break;
      case "error":
        setError(String(data.message || "Terjadi kesalahan pada AI lokal."));
        setStatus("error");
        break;
      default:
        break;
    }
  }, []);

  const start = useCallback(
    (device: "webgpu" | "wasm") => {
      terminate();
      setError(null);
      setNotice(null);
      setResponse("");
      setProgress(0);
      setProgressLabel("Menyiapkan model...");
      setStatus("loading");
      setActiveDevice(device);

      try {
        const worker = new Worker("/ai-worker.js", { type: "module" });
        worker.onmessage = handleMessage;
        worker.onerror = (event) => {
          setError(event.message || "Worker AI lokal gagal dimuat.");
          setStatus("error");
        };
        workerRef.current = worker;
        worker.postMessage({ type: "init", device });
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : "AI lokal tidak dapat dijalankan di browser ini."
        );
        setStatus("error");
      }
    },
    [handleMessage, terminate]
  );

  const openConsent = useCallback(() => {
    const requestId = preflightRequestRef.current + 1;
    preflightRequestRef.current = requestId;
    setPreflight(null);
    setPreflightStatus("checking");
    setConsentOpen(true);

    void collectLocalDevicePreflight()
      .then((result) => {
        if (preflightRequestRef.current !== requestId) return;
        setPreflight(result);
        setPreflightStatus("done");
      })
      .catch(() => {
        if (preflightRequestRef.current !== requestId) return;
        setPreflightStatus("done");
      });
  }, []);

  const closeConsent = useCallback(() => setConsentOpen(false), []);

  const confirmDownload = useCallback(() => {
    setConsentOpen(false);
    const device =
      preflight?.webgpuAdapter === false ? "wasm" : webgpu ? "webgpu" : "wasm";
    start(device);
  }, [preflight, start, webgpu]);

  const runPrompt = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const text = prompt.trim();
      if (!text || status !== "ready" || !workerRef.current) return;

      setError(null);
      setResponse("");
      setContextUsed(null);

      // Panel lokal tidak melewati pipeline keselamatan server. Pesan berisiko
      // tidak diserahkan ke model kecil; tampilkan balasan aman tanpa angka.
      if (detectLocalCrisis(text)) {
        setNotice(
          "Pesan ini tidak diteruskan ke model. Bila kamu dalam bahaya, hubungi orang tepercaya atau layanan darurat setempat."
        );
        setResponse(LOCAL_CRISIS_REPLY);
        return;
      }

      const entry = selectLocalKnowledge(text, knowledge);
      setContextUsed(entry);
      setStatus("generating");
      workerRef.current.postMessage({
        type: "generate",
        prompt: text,
        system: buildLocalAISystemPrompt(entry),
        device: activeDevice,
        maxNewTokens: 128,
      });
    },
    [activeDevice, knowledge, prompt, status]
  );

  const cancel = useCallback(() => {
    terminate();
    setProgress(null);
    setProgressLabel("");
    setContextUsed(null);
    setStatus("idle");
    setNotice(
      "Proses dihentikan dan model dilepas dari memori. Kamu bisa memulainya lagi kapan saja."
    );
  }, [terminate]);

  const reset = useCallback(() => {
    terminate();
    setProgress(null);
    setProgressLabel("");
    setError(null);
    setResponse("");
    setContextUsed(null);
    setPrompt("");
    setStatus("idle");
    setNotice(
      "Sesi di tab ini dibersihkan. Cache model tetap tersimpan; gunakan “Hapus cache model” untuk menghapus unduhan."
    );
  }, [terminate]);

  const clearCache = useCallback(async () => {
    setCacheBusy(true);
    try {
      const result = await clearLocalModelCache();
      if (!result.supported) {
        setNotice(
          "Browser ini tidak menyediakan Cache Storage, jadi cache model tidak dapat dihapus dari halaman ini."
        );
      } else if (result.deleted.length === 0) {
        setNotice(
          "Tidak ada cache model yang ditemukan. Mungkin model belum pernah diunduh atau cache sudah dibersihkan."
        );
      } else {
        setNotice(
          `Cache model dihapus (${result.deleted.length} cache). Unduhan berikutnya akan mengambil ulang ±750 MB.`
        );
      }
    } catch {
      setNotice(
        "Cache model tidak dapat dihapus. Coba bersihkan data situs dari pengaturan browser."
      );
    } finally {
      setCacheBusy(false);
    }
  }, []);

  return (
    <section
      aria-labelledby="local-ai-heading"
      className="mt-6 rounded-xl border border-border bg-surface p-6"
    >
      <h2 id="local-ai-heading" className="text-lg font-semibold text-text">
        AI lokal (eksperimental)
      </h2>
      <p className="mt-2 text-sm text-muted-text">
        Uji apakah perangkat ini bisa menjalankan model bahasa kecil langsung di
        browser. Tidak ada teks percakapan yang dikirim untuk inferensi. Model
        boleh merujuk ringkasan artikel edukasi yang sudah dibundel; tidak ada
        pencarian internet saat menjawab.
      </p>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-text">
        <dt className="font-medium text-text">Model</dt>
        <dd>
          {MODEL_LABEL} ({MODEL_DTYPE})
        </dd>
        <dt className="font-medium text-text">Unduhan</dt>
        <dd>{MODEL_SIZE}, sekali klik</dd>
        <dt className="font-medium text-text">WebGPU</dt>
        <dd>
          {preflight?.webgpuAdapter === false
            ? "tidak dapat diinisialisasi (WebAssembly)"
            : webgpu
              ? "terdeteksi"
              : "tidak terdeteksi (WebAssembly)"}
        </dd>
      </dl>

      {notice && (
        <p role="status" className="mt-3 text-xs text-muted-text">
          {notice}
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-danger/40 bg-danger/5 p-3 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {!hydrated && (
        <p className="mt-4 text-sm text-muted-text">Memeriksa dukungan…</p>
      )}

      {hydrated && !supported && (
        <div className="mt-4 rounded-lg border border-warning/40 bg-warning/5 p-4 text-sm text-text">
          <p className="font-medium text-warning">
            AI lokal tidak tersedia di browser ini
          </p>
          <p className="mt-2">
            Browser ini belum mendukung Web Worker, yang dibutuhkan untuk
            menjalankan model secara lokal. Kami tidak akan mengalihkan ke
            penyedia AI eksternal. Kamu tetap bisa membaca materi edukasi.
          </p>
        </div>
      )}

      {hydrated && supported && status === "idle" && (
        <div className="mt-4">
          <button
            type="button"
            onClick={openConsent}
            className="rounded-lg bg-primary px-5 py-3 text-sm font-medium text-white hover:bg-primary-hover btn-focus"
          >
            Coba AI lokal
          </button>
        </div>
      )}

      {status === "loading" && (
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-muted-text">
            <span>Mengunduh & menyiapkan model…</span>
            <span aria-live="polite">
              {progress !== null ? `${progress}%` : "…"}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Progres unduhan model"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress ?? 0}
            className="mt-2 h-2 w-full overflow-hidden rounded-full bg-accent-soft"
          >
            <div
              className="h-full bg-primary transition-[width]"
              style={{ width: `${progress ?? 0}%` }}
            />
          </div>
          {progressLabel && (
            <p className="mt-2 truncate text-xs text-muted-text">
              {progressLabel}
            </p>
          )}
          <button
            type="button"
            onClick={cancel}
            className="mt-3 rounded-lg border border-border px-4 py-2 text-sm text-text hover:bg-accent-soft btn-focus"
          >
            Batalkan
          </button>
        </div>
      )}

      {(status === "ready" || status === "generating") && (
        <form onSubmit={runPrompt} className="mt-4">
          <label
            htmlFor="local-ai-prompt"
            className="block text-sm font-medium text-text"
          >
            Pesan uji
          </label>
          <textarea
            id="local-ai-prompt"
            rows={2}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value.slice(0, 500))}
            maxLength={500}
            className="mt-2 w-full resize-none rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text placeholder:text-muted-text"
            placeholder="Contoh: Saya merasa cemas akhir-akhir ini."
          />
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <button
              type="submit"
              disabled={status === "generating" || !prompt.trim()}
              className="flex-1 rounded-lg bg-primary px-5 py-3 text-sm font-medium text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 btn-focus"
            >
              {status === "generating" ? "Memproses…" : "Jalankan di perangkat"}
            </button>
            <button
              type="button"
              onClick={cancel}
              className="flex-1 rounded-lg border border-border px-5 py-3 text-sm text-text hover:bg-accent-soft btn-focus"
            >
              Hentikan
            </button>
          </div>
          {status === "generating" && (
            <p className="mt-2 text-xs text-muted-text" role="status">
              Model sedang menyusun jawaban di perangkat kamu. Di perangkat
              tanpa WebGPU, ini bisa memakan puluhan detik.
            </p>
          )}
        </form>
      )}

      {(response || status === "generating") && (
        <div
          role="status"
          aria-label="Hasil AI lokal"
          className="mt-4 rounded-lg border border-border bg-accent-soft p-4 text-sm whitespace-pre-wrap text-text"
        >
          {response || "…"}
        </div>
      )}

      {contextUsed && (response || status === "generating") && (
        <p role="note" className="mt-2 text-xs text-muted-text">
          Konteks lokal:{" "}
          <Link
            href={`/education/${contextUsed.slug}`}
            className="font-medium text-primary underline"
          >
            {contextUsed.title}
          </Link>
        </p>
      )}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        {(status === "ready" ||
          status === "generating" ||
          status === "error") && (
          <button
            type="button"
            onClick={reset}
            className="rounded-lg border border-danger/50 px-4 py-2 text-sm text-danger hover:bg-danger/5 btn-focus"
          >
            Hapus sesi AI lokal
          </button>
        )}

        {hydrated && cacheSupported && (
          <button
            type="button"
            onClick={() => void clearCache()}
            disabled={cacheBusy || status === "loading"}
            className="rounded-lg border border-border px-4 py-2 text-sm text-text hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60 btn-focus"
          >
            {cacheBusy ? "Menghapus cache…" : "Hapus cache model"}
          </button>
        )}
      </div>

      {hydrated && cacheSupported && (
        <p className="mt-2 text-xs text-muted-text">
          “Hapus cache model” menghapus bobot ±750 MB dari Cache Storage.
          Unduhan berikutnya akan mengambil ulang; cache HTTP library tetap
          dikelola browser.
        </p>
      )}

      <AIConsentModal
        open={consentOpen}
        modelName={MODEL_LABEL}
        modelSizeLabel={MODEL_SIZE}
        webgpuAvailable={webgpu}
        preflightStatus={preflightStatus}
        preflight={preflight}
        onCancel={closeConsent}
        onConfirm={confirmDownload}
      />
    </section>
  );
}
