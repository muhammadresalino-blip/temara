// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AIConsentModal } from "@/components/AIConsentModal";
import type { LocalDevicePreflight } from "@/lib/local-device-preflight";

afterEach(cleanup);

const readyPreflight: LocalDevicePreflight = {
  storageFreeBytes: 2 * 1024 ** 3,
  storageQuotaBytes: 10 * 1024 ** 3,
  deviceMemoryGb: 8,
  webgpuAdapter: true,
  saveData: false,
  effectiveType: "4g",
};

function renderModal(preflight: LocalDevicePreflight = readyPreflight) {
  return render(
    <AIConsentModal
      open
      modelName="Qwen2.5-0.5B-Instruct"
      modelSizeLabel="± 750 MB"
      webgpuAvailable
      preflightStatus="done"
      preflight={preflight}
      onCancel={() => {}}
      onConfirm={() => {}}
    />
  );
}

describe("AIConsentModal", () => {
  it("blocks the download when free storage is below the model size", () => {
    renderModal({
      ...readyPreflight,
      storageFreeBytes: 100 * 1024 ** 2,
      deviceMemoryGb: 2,
    });

    expect(
      screen.getByText(/lebih kecil dari unduhan ±750 MB/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/RAM 2 GB/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Ruang tidak cukup/i })
    ).toBeDisabled();
  });

  it("shows the measured storage and lets the download start when it fits", () => {
    renderModal();

    expect(screen.getByText("2.0 GB")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Unduh & mulai/i })
    ).toBeEnabled();
  });

  it("traps Tab focus inside the dialog", () => {
    renderModal();

    const cancel = screen.getByRole("button", { name: /Tidak sekarang/i });
    const confirm = screen.getByRole("button", { name: /Unduh & mulai/i });

    expect(confirm).toHaveFocus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(cancel).toHaveFocus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(confirm).toHaveFocus();
  });

  it("closes on Escape and restores focus to the trigger", () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            buka
          </button>
          <AIConsentModal
            open={open}
            modelName="Qwen2.5-0.5B-Instruct"
            modelSizeLabel="± 750 MB"
            webgpuAvailable
            preflightStatus="done"
            preflight={readyPreflight}
            onCancel={() => setOpen(false)}
            onConfirm={() => {}}
          />
        </>
      );
    }

    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "buka" });
    trigger.focus();
    fireEvent.click(trigger);

    expect(
      screen.getByRole("button", { name: /Unduh & mulai/i })
    ).toHaveFocus();

    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("disables confirmation while the device probe is running", () => {
    render(
      <AIConsentModal
        open
        modelName="Qwen2.5-0.5B-Instruct"
        modelSizeLabel="± 750 MB"
        webgpuAvailable
        preflightStatus="checking"
        preflight={null}
        onCancel={() => {}}
        onConfirm={() => {}}
      />
    );

    expect(
      screen.getByRole("button", { name: /Memeriksa perangkat/i })
    ).toBeDisabled();
  });

  it("warns about WebAssembly fallback and mobile data", () => {
    renderModal({
      ...readyPreflight,
      webgpuAdapter: false,
      effectiveType: "3g",
    });

    expect(
      screen.getByText(/WebGPU terdeteksi tetapi tidak dapat diinisialisasi/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Browser melaporkan jaringan 3g/i)
    ).toBeInTheDocument();
  });
});
