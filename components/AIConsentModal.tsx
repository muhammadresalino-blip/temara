"use client";

import { useEffect, useRef } from "react";
import {
  formatBytes,
  hasEnoughStorage,
  preflightWarnings,
  type LocalDevicePreflight,
} from "@/lib/local-device-preflight";

type AIConsentModalProps = {
  open: boolean;
  modelName: string;
  modelSizeLabel: string;
  webgpuAvailable: boolean;
  preflightStatus: "checking" | "done";
  preflight: LocalDevicePreflight | null;
  onCancel: () => void;
  onConfirm: () => void;
};

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Consent gate shown before any model download starts.
 *
 * The download is always user-initiated. Nothing is fetched until the person
 * presses "Unduh & mulai". The dialog traps focus, restores it on close, and
 * reports device/storage warnings collected before consent.
 */
export function AIConsentModal({
  open,
  modelName,
  modelSizeLabel,
  webgpuAvailable,
  preflightStatus,
  preflight,
  onCancel,
  onConfirm,
}: AIConsentModalProps) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // The confirm button is disabled until the probe finishes, so focus the
    // dialog itself first. A second effect moves focus once confirm is enabled.
    dialogRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
        return;
      }
      if (event.key !== "Tab") return;

      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((element) => !element.hasAttribute("disabled"));
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !dialog.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocusedRef.current?.isConnected) {
        previouslyFocusedRef.current.focus();
      }
    };
  }, [open, onCancel]);

  useEffect(() => {
    if (!open) return;
    const blocked =
      preflightStatus === "checking" ||
      (preflight !== null && !hasEnoughStorage(preflight));
    if (blocked) return;

    const active = document.activeElement;
    if (active === dialogRef.current || active === document.body) {
      confirmRef.current?.focus();
    }
  }, [open, preflight, preflightStatus]);

  if (!open) return null;

  const checking = preflightStatus === "checking";
  const warnings = preflight ? preflightWarnings(preflight) : [];
  const storageBlocked = preflight !== null && !hasEnoughStorage(preflight);
  const confirmDisabled = checking || storageBlocked;

  const webgpuLabel = checking
    ? "memeriksa…"
    : preflight?.webgpuAdapter === true
      ? "siap"
      : preflight?.webgpuAdapter === false
        ? "tidak dapat diinisialisasi (memakai WebAssembly)"
        : webgpuAvailable
          ? "terdeteksi, adapter belum diuji"
          : "tidak tersedia (memakai WebAssembly)";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="local-ai-consent-title"
        aria-describedby="local-ai-consent-desc"
        tabIndex={-1}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-surface p-6 shadow-xl focus:outline-none"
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
            Hugging Face. Unduhan ini hanya terjadi setelah kamu menyetujuinya.
          </p>
          <p>
            Setelah itu, semua proses AI berjalan di browser kamu. Teks
            percakapan tidak dikirim ke server mana pun untuk inferensi.
          </p>

          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-lg bg-accent-soft p-3 text-xs">
            <dt className="font-medium text-text">Ruang kosong</dt>
            <dd className="text-muted-text">
              {checking
                ? "memeriksa…"
                : formatBytes(preflight?.storageFreeBytes ?? null)}
            </dd>
            <dt className="font-medium text-text">RAM dilaporkan</dt>
            <dd className="text-muted-text">
              {checking
                ? "memeriksa…"
                : preflight?.deviceMemoryGb
                  ? `${preflight.deviceMemoryGb} GB`
                  : "tidak dilaporkan browser"}
            </dd>
            <dt className="font-medium text-text">WebGPU</dt>
            <dd className="text-muted-text">{webgpuLabel}</dd>
          </dl>

          <p className="text-xs text-muted-text">
            Unduhan ±750 MB. Sebaiknya gunakan Wi-Fi; kuota data seluler bisa
            terpakai. Perangkat yang lebih lama bisa terasa lambat. Kamu tetap
            dapat menghentikan proses kapan saja.
          </p>

          {warnings.length > 0 && (
            <ul
              role="alert"
              className="list-disc space-y-1 rounded-lg border border-warning/40 bg-warning/5 p-3 pl-7 text-xs text-text"
            >
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          )}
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
            disabled={confirmDisabled}
            className="flex-1 rounded-lg bg-primary px-5 py-3 text-sm font-medium text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 btn-focus"
          >
            {checking
              ? "Memeriksa perangkat…"
              : storageBlocked
                ? "Ruang tidak cukup"
                : "Unduh & mulai"}
          </button>
        </div>
      </div>
    </div>
  );
}
