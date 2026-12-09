// @vitest-environment jsdom
/**
 * Frontend tests for the interactive landing chat.
 *
 * They mock only the network boundary and exercise the real component: the
 * consent gate, session bootstrap, retry after expiry, and error states.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ChatPreview from "@/components/layout/ChatPreview";

/** Minimal Response stand-in: the component only reads ok, status, and json(). */
function jsonResponse(data: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  } as Response;
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function typeAndSend(text: string) {
  fireEvent.change(screen.getByLabelText(/Tulis pesan untuk Temara/i), {
    target: { value: text },
  });
  fireEvent.click(screen.getByRole("button", { name: /Kirim pesan/i }));
}

describe("landing chat preview", () => {
  it("links to the full consultation", () => {
    render(<ChatPreview />);

    expect(
      screen.getByRole("link", { name: /Lanjutkan di konsultasi/i })
    ).toHaveAttribute("href", "/consultation");
  });

  it("shows the sample conversation and the composer", () => {
    render(<ChatPreview />);

    expect(
      screen.getByText(/Akhir-akhir ini aku susah tidur/i)
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/Tulis apa saja yang ingin kamu ceritakan/i)
    ).toBeInTheDocument();
  });

  it("asks for consent before sending the first message", () => {
    render(<ChatPreview />);

    typeAndSend("halo, aku sedang sedih");

    expect(
      screen.getByRole("dialog", { name: /Persetujuan sebelum mulai/i })
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("creates a session, sends the message, and shows the reply", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ session: { status: "active" } }))
      .mockResolvedValueOnce(jsonResponse({ message: "Balasan uji yang aman." }));

    render(<ChatPreview />);
    typeAndSend("halo, aku sedang sedih");
    fireEvent.click(screen.getByRole("button", { name: /Setuju & kirim/i }));

    expect(await screen.findByText("Balasan uji yang aman.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/v1/sessions");
    expect(fetchMock.mock.calls[1][0]).toBe(
      "/api/v1/consultations/messages"
    );
  });

  it("starts a new session once when the old one expired", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ session: { status: "active" } }))
      .mockResolvedValueOnce(jsonResponse({}, 410))
      .mockResolvedValueOnce(jsonResponse({ session: { status: "active" } }))
      .mockResolvedValueOnce(jsonResponse({ message: "Sesi baru siap." }));

    render(<ChatPreview />);
    typeAndSend("halo lagi");
    fireEvent.click(screen.getByRole("button", { name: /Setuju & kirim/i }));

    expect(await screen.findByText("Sesi baru siap.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("explains the rate limit instead of failing silently", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ session: { status: "active" } }))
      .mockResolvedValueOnce(jsonResponse({}, 429));

    render(<ChatPreview />);
    typeAndSend("halo");
    fireEvent.click(screen.getByRole("button", { name: /Setuju & kirim/i }));

    expect(
      await screen.findByText(/Terlalu banyak pesan/i)
    ).toBeInTheDocument();
  });

  it("shows a friendly error when the service is unavailable", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, 500));

    render(<ChatPreview />);
    typeAndSend("halo");
    fireEvent.click(screen.getByRole("button", { name: /Setuju & kirim/i }));

    expect(
      await screen.findByText(/Layanan demo sementara tidak tersedia/i)
    ).toBeInTheDocument();
  });
});
