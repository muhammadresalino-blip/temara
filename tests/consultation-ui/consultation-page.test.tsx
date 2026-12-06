// @vitest-environment jsdom
/**
 * Frontend integration tests for the real consultation page.
 *
 * They render `app/consultation/page.tsx` (not a synthetic fragment) and mock
 * only the network boundary, so the consent gate, composer, loading, retry,
 * expiry, safety review, and Action Plan gating are exercised together.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import ConsultationPage from "@/app/consultation/page";

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

/** Minimal Response stand-in: the page only reads ok, status, and json(). */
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
  pushMock.mockReset();
  sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function startDemoSession() {
  fetchMock.mockResolvedValueOnce(
    jsonResponse({
      demoMode: true,
      consultationStage: "opening",
      openingMessage:
        "Selamat datang di Temara. Ceritakan apa yang sedang terasa berat.",
    })
  );

  fireEvent.click(
    screen.getByRole("button", { name: /Saya mengerti, mulai/i })
  );
  await screen.findByText(/Mode demo/);
}

function typeAndSend(text: string) {
  fireEvent.change(screen.getByLabelText(/Pesanmu/i), {
    target: { value: text },
  });
  fireEvent.click(screen.getByRole("button", { name: /^Kirim$/ }));
}

describe("consultation page", () => {
  it("shows the privacy notice before any session starts", () => {
    render(<ConsultationPage />);

    expect(
      screen.getByRole("heading", { name: /Sebelum kamu mulai/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/30 menit tidak aktif/)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("labels the mock provider as a demo after starting", async () => {
    render(<ConsultationPage />);
    await startDemoSession();

    expect(screen.getByText(/Mode demo/)).toBeInTheDocument();
    expect(
      screen.getByText(/Selamat datang di Temara/)
    ).toBeInTheDocument();
    expect(screen.getByText(/Tahap: Memulai/)).toBeInTheDocument();
  });

  it("shows a loading state and appends the assistant reply", async () => {
    render(<ConsultationPage />);
    await startDemoSession();

    let resolveReply!: (value: Response) => void;
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        resolveReply = resolve;
      })
    );

    typeAndSend("Aku kewalahan dengan pekerjaan");

    expect(
      screen.getByRole("button", { name: /Mengirim/ })
    ).toBeDisabled();
    expect(screen.getByText(/Temara sedang menulis/)).toBeInTheDocument();

    resolveReply(
      jsonResponse({
        message: "Terima kasih sudah berbagi.",
        consultation: { stage: "understanding" },
        safety: { status: "normal" },
      })
    );

    await screen.findByText("Terima kasih sudah berbagi.");
    expect(screen.getByText(/Tahap: Mengenal ceritamu/)).toBeInTheDocument();
  });

  it("offers a manual retry after a provider failure without duplicating the message", async () => {
    render(<ConsultationPage />);
    await startDemoSession();

    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          error: {
            code: "AI_PROVIDER_UNAVAILABLE",
            message: "Layanan AI sementara tidak tersedia. Silakan coba lagi.",
          },
        },
        503
      )
    );

    typeAndSend("Aku kewalahan");
    await screen.findByRole("alert");
    expect(
      screen.getByText(/Layanan AI sementara tidak tersedia/)
    ).toBeInTheDocument();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        message: "Aku di sini mendengarkan.",
        consultation: { stage: "understanding" },
        safety: { status: "normal" },
      })
    );

    fireEvent.click(screen.getByRole("button", { name: /Coba lagi/ }));
    await screen.findByText("Aku di sini mendengarkan.");

    // The optimistic bubble is not duplicated by the retry.
    expect(screen.getAllByText("Aku kewalahan")).toHaveLength(1);
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/v1/consultations/messages",
      expect.objectContaining({
        body: JSON.stringify({ message: "Aku kewalahan" }),
      })
    );
  });

  it("marks the session expired and offers a new one", async () => {
    render(<ConsultationPage />);
    await startDemoSession();

    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        { error: { code: "SESSION_EXPIRED", message: "Sesi berakhir." } },
        410
      )
    );

    typeAndSend("halo");

    expect(
      await screen.findByRole("button", { name: /Mulai sesi baru/ })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Kirim$/ })).toBeDisabled();
  });

  it("shows the safety clarification and pauses the action plan", async () => {
    render(<ConsultationPage />);
    await startDemoSession();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        message: "Apakah kamu sedang merasa aman?",
        consultation: { stage: "opening", nextAction: "clarify_safety" },
        safety: { status: "needs_attention" },
      })
    );

    typeAndSend("aku tidak ada harapan");

    await screen.findByRole("heading", {
      name: /Kami ingin memastikan kamu aman/,
    });
    expect(
      screen.getByRole("button", { name: /Buat ringkasan langkah/ })
    ).toBeDisabled();
  });

  it("enables the action plan only after enough turns at the recommendation stage", async () => {
    render(<ConsultationPage />);
    await startDemoSession();

    const planButton = () =>
      screen.getByRole("button", { name: /Buat ringkasan langkah/ });

    expect(planButton()).toBeDisabled();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        message: "Ceritakan lebih lanjut.",
        consultation: { stage: "understanding" },
        safety: { status: "normal" },
      })
    );
    typeAndSend("Aku kewalahan");
    await screen.findByText("Ceritakan lebih lanjut.");
    expect(planButton()).toBeDisabled();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        message: "Ini beberapa langkah awal.",
        consultation: { stage: "recommendation" },
        safety: { status: "normal" },
      })
    );
    typeAndSend("Aku minta saran");
    await screen.findByText("Ini beberapa langkah awal.");
    expect(planButton()).toBeEnabled();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ actionPlan: { title: "Rencana Langkah Awal" } })
    );
    fireEvent.click(planButton());

    await waitFor(() =>
      expect(pushMock).toHaveBeenCalledWith("/action-plan")
    );
    expect(
      JSON.parse(sessionStorage.getItem("temara_plan") ?? "null")
    ).toEqual({ title: "Rencana Langkah Awal" });
  });

  it("has no serious or critical axe violations during an active session", async () => {
    const { container } = render(<ConsultationPage />);
    await startDemoSession();

    const results = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });

    const serious = results.violations.filter(
      (violation) =>
        violation.impact === "serious" || violation.impact === "critical"
    );

    expect(
      serious.map((violation) => `${violation.id}: ${violation.help}`)
    ).toEqual([]);
  });
});
