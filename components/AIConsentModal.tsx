"use client";

import { useEffect, useRef } from "react";

type AIConsentModalProps = {
  open: boolean;
  modelName: string;
  modelSizeLabel: string;
  webgpuAvailable: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

/**
 * Consent gate shown before any model download starts.
 *
 * The download is always user-initiated. Nothing is fetched until the person
 * presses "Unduh & mulai".
 */
export function AIConsentModal({
  open,
  modelName,
  modelSizeLabel,
  webgpuAvailable,
  onCancel,
  onConfirm,
}: AIConsentModalProps) {
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    // Move focus into the dialog so keyboard users are not stranded.
    confirmRef.current?.focus();

    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="local-ai-consent-title"
        aria-describedby="local-ai-consent-desc"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-surface p-6 shadow-xl"
      >
        <h2
          id="local-ai-consent-title"
          className="text-lg font-semibold text-text"
        >
          Jalankan AI lokal di perangkat ini?
        </h2>

        <div id="local-ai-consent-desc" className="mt-3 space-y-3 text-sm text-text">
          <p>
            Model <span className="font-medium">{modelName}</span> akan diunduh
            sekitar <span className="font-medium">{modelSizeLabel}</span> dari
            Hugging Face. Unduhan ini hanya terjadi sekali dan hanya setelah
            kamu menyetujuinya.
          </p>
          <p>
            Setelah itu, semua proses AI berjalan di browser kamu. Teks
            percakapan tidak dikirim ke server mana pun untuk inferensi.
          </p>
          <p className="text-muted-text">
            Perangkat yang lebih lama bisa terasa lambat. Kamu tetap dapat
            menghentikan proses kapan saja.
          </p>
          <p className="text-xs text-muted-text">
            Akselerasi WebGPU:{" "}
            {webgpuAvailable ? "tersedia di perangkat ini" : "tidak tersedia (memakai WebAssembly)"}.
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-lg border border-border px-5 py-3 text-sm text-text hover:bg-accent-soft btn-focus"
          >
            Tidak sekarang
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            className="flex-1 rounded-lg bg-primary px-5 py-3 text-sm font-medium text-white hover:bg-primary-hover btn-focus"
          >
            Unduh &amp; mulai
          </button>
        </div>
      </div>
    </div>
  );
}
