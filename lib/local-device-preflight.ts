/**
 * Client-side device and storage checks for the opt-in local model.
 *
 * These helpers never download anything. They only read what the browser is
 * willing to report, so the consent dialog can be honest about storage, memory,
 * network cost, and WebGPU availability before 750 MB is fetched.
 */

export const LOCAL_MODEL_BYTES = 750 * 1024 * 1024;
/**
 * Free space below this is technically enough for the weights, but leaves very
 * little headroom for the browser cache and temporary files.
 */
export const LOCAL_MODEL_COMFORT_BYTES = 900 * 1024 * 1024;

export type LocalDevicePreflight = {
  storageFreeBytes: number | null;
  storageQuotaBytes: number | null;
  deviceMemoryGb: number | null;
  /** true: adapter obtained, false: WebGPU present but unusable, null: unknown/absent. */
  webgpuAdapter: boolean | null;
  saveData: boolean;
  effectiveType: string | null;
};

type NavigatorWithHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
  gpu?: { requestAdapter?: () => Promise<unknown | null> };
};

export function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0) {
    return "tidak dapat diperiksa";
  }
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  return `${Math.round(bytes / 1024 ** 2)} MB`;
}

/**
 * Transformers.js stores weights in the Cache API. Match only cache names that
 * belong to the model library so unrelated caches are never touched.
 */
export function isLocalModelCacheName(name: string): boolean {
  return /transformers|huggingface|hf[-_]/i.test(name);
}

export function hasEnoughStorage(preflight: LocalDevicePreflight): boolean {
  return (
    preflight.storageFreeBytes === null ||
    preflight.storageFreeBytes >= LOCAL_MODEL_BYTES
  );
}

export function preflightWarnings(
  preflight: LocalDevicePreflight
): string[] {
  const warnings: string[] = [];

  if (
    preflight.storageFreeBytes !== null &&
    preflight.storageFreeBytes < LOCAL_MODEL_COMFORT_BYTES
  ) {
    warnings.push(
      preflight.storageFreeBytes < LOCAL_MODEL_BYTES
        ? `Ruang penyimpanan tersisa ${formatBytes(preflight.storageFreeBytes)}, lebih kecil dari unduhan ±750 MB.`
        : `Ruang penyimpanan tersisa ${formatBytes(preflight.storageFreeBytes)}. Unduhan ±750 MB kemungkinan muat, tetapi ruang cadangan tipis.`
    );
  }

  if (preflight.deviceMemoryGb !== null && preflight.deviceMemoryGb < 4) {
    warnings.push(
      `Browser melaporkan RAM ${preflight.deviceMemoryGb} GB. Model ini mungkin lambat atau gagal dimuat.`
    );
  }

  if (preflight.webgpuAdapter === false) {
    warnings.push(
      "WebGPU terdeteksi tetapi tidak dapat diinisialisasi. Model akan memakai WebAssembly yang jauh lebih lambat."
    );
  }

  if (preflight.saveData) {
    warnings.push(
      "Mode hemat data aktif. Unduhan ±750 MB dapat memakai kuota data yang besar."
    );
  } else if (
    preflight.effectiveType &&
    /^(slow-2g|2g|3g)$/i.test(preflight.effectiveType)
  ) {
    warnings.push(
      `Browser melaporkan jaringan ${preflight.effectiveType}. Sebaiknya tunggu Wi-Fi sebelum mengunduh ±750 MB.`
    );
  }

  return warnings;
}

const PROBE_TIMEOUT_MS = 2500;

async function withTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), PROBE_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Best-effort probe. Every field is nullable on purpose: a browser that does
 * not expose an API is "unknown", not "unsupported".
 */
export async function collectLocalDevicePreflight(): Promise<LocalDevicePreflight> {
  const nav =
    typeof navigator === "undefined"
      ? null
      : (navigator as NavigatorWithHints);

  let quota: number | null = null;
  let free: number | null = null;
  try {
    if (nav?.storage?.estimate) {
      const estimate = await withTimeout<StorageEstimate | undefined>(
        nav.storage.estimate(),
        undefined
      );
      if (
        estimate &&
        typeof estimate.quota === "number" &&
        typeof estimate.usage === "number" &&
        estimate.quota > 0
      ) {
        quota = estimate.quota;
        free = Math.max(0, estimate.quota - estimate.usage);
      }
    }
  } catch {
    // Leave storage as unknown; never block on a failed probe.
  }

  let webgpuAdapter: boolean | null = null;
  try {
    if (nav?.gpu?.requestAdapter) {
      const adapter = await withTimeout<unknown | null>(
        nav.gpu.requestAdapter(),
        null
      );
      webgpuAdapter = Boolean(adapter);
    }
  } catch {
    webgpuAdapter = false;
  }

  return {
    storageFreeBytes: free,
    storageQuotaBytes: quota,
    deviceMemoryGb:
      typeof nav?.deviceMemory === "number" && nav.deviceMemory > 0
        ? nav.deviceMemory
        : null,
    webgpuAdapter,
    saveData: nav?.connection?.saveData === true,
    effectiveType:
      typeof nav?.connection?.effectiveType === "string"
        ? nav.connection.effectiveType
        : null,
  };
}

/**
 * Delete only model weights from the Cache API. The HTTP cache for the pinned
 * library script is managed by the browser and cannot be cleared from here.
 */
export async function clearLocalModelCache(): Promise<{
  supported: boolean;
  deleted: string[];
}> {
  if (typeof caches === "undefined") {
    return { supported: false, deleted: [] };
  }

  const names = await caches.keys();
  const targets = names.filter(isLocalModelCacheName);
  const results = await Promise.all(
    targets.map(async (name) => ((await caches.delete(name)) ? name : null))
  );

  return {
    supported: true,
    deleted: results.filter((name): name is string => name !== null),
  };
}
