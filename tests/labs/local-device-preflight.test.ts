import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearLocalModelCache,
  formatBytes,
  hasEnoughStorage,
  isLocalModelCacheName,
  preflightWarnings,
  type LocalDevicePreflight,
} from "@/lib/local-device-preflight";

afterEach(() => {
  vi.unstubAllGlobals();
});

const base: LocalDevicePreflight = {
  storageFreeBytes: 2 * 1024 ** 3,
  storageQuotaBytes: 10 * 1024 ** 3,
  deviceMemoryGb: 8,
  webgpuAdapter: true,
  saveData: false,
  effectiveType: "4g",
};

describe("formatBytes", () => {
  it("formats gigabytes and megabytes", () => {
    expect(formatBytes(2 * 1024 ** 3)).toBe("2.0 GB");
    expect(formatBytes(500 * 1024 ** 2)).toBe("500 MB");
  });

  it("returns an honest unknown label", () => {
    expect(formatBytes(null)).toBe("tidak dapat diperiksa");
    expect(formatBytes(Number.NaN)).toBe("tidak dapat diperiksa");
  });
});

describe("isLocalModelCacheName", () => {
  it("matches only model-library caches", () => {
    expect(isLocalModelCacheName("transformers-cache")).toBe(true);
    expect(isLocalModelCacheName("huggingface-assets")).toBe(true);
    expect(isLocalModelCacheName("hf-model")).toBe(true);
    expect(isLocalModelCacheName("unrelated-cache")).toBe(false);
  });
});

describe("hasEnoughStorage", () => {
  it("allows unknown storage but rejects a clear shortfall", () => {
    expect(hasEnoughStorage({ ...base, storageFreeBytes: null })).toBe(true);
    expect(hasEnoughStorage({ ...base, storageFreeBytes: 800 * 1024 ** 2 })).toBe(
      true
    );
    expect(hasEnoughStorage({ ...base, storageFreeBytes: 700 * 1024 ** 2 })).toBe(
      false
    );
  });
});

describe("preflightWarnings", () => {
  it("returns no warnings for a comfortable device", () => {
    expect(preflightWarnings(base)).toEqual([]);
  });

  it("warns when storage is below the download size", () => {
    const warnings = preflightWarnings({
      ...base,
      storageFreeBytes: 700 * 1024 ** 2,
    });
    expect(warnings.join(" ")).toMatch(/lebih kecil dari unduhan ±750 MB/i);
  });

  it("warns when storage fits but leaves little headroom", () => {
    const warnings = preflightWarnings({
      ...base,
      storageFreeBytes: 800 * 1024 ** 2,
    });
    expect(warnings.join(" ")).toMatch(/ruang cadangan tipis/i);
  });

  it("warns about low reported RAM, WebGPU fallback, and slow networks", () => {
    const warnings = preflightWarnings({
      ...base,
      deviceMemoryGb: 2,
      webgpuAdapter: false,
      effectiveType: "3g",
    });
    const text = warnings.join(" ");
    expect(text).toMatch(/RAM 2 GB/i);
    expect(text).toMatch(/WebAssembly/i);
    expect(text).toMatch(/melaporkan jaringan 3g/i);
  });

  it("warns when data saver is on", () => {
    const warnings = preflightWarnings({ ...base, saveData: true });
    expect(warnings.join(" ")).toMatch(/hemat data/i);
  });
});

describe("clearLocalModelCache", () => {
  it("deletes only model caches", async () => {
    const deleteMock = vi.fn(async () => true);
    vi.stubGlobal("caches", {
      keys: vi.fn(async () => ["transformers-cache", "other-cache"]),
      delete: deleteMock,
    });

    const result = await clearLocalModelCache();

    expect(result).toEqual({
      supported: true,
      deleted: ["transformers-cache"],
    });
    expect(deleteMock).toHaveBeenCalledTimes(1);
    expect(deleteMock).toHaveBeenCalledWith("transformers-cache");
  });

  it("reports an unsupported browser without throwing", async () => {
    vi.stubGlobal("caches", undefined);

    await expect(clearLocalModelCache()).resolves.toEqual({
      supported: false,
      deleted: [],
    });
  });
});
