// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import PrivacyPage from "@/app/privacy/page";

afterEach(cleanup);

describe("privacy page", () => {
  it("describes the default server mode honestly", () => {
    render(<PrivacyPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: /Privasi & Keselamatan/i })
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/pendamping berbasis aturan/i, { exact: false }).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/tidak memakai API key/i, { exact: false }).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/tidak ada penyedia AI eksternal/i, { exact: false })
        .length
    ).toBeGreaterThan(0);
  });

  it("documents the optional local AI downloads and privacy boundary", () => {
    render(<PrivacyPage />);

    expect(
      screen.getAllByText(/jsDelivr/i, { exact: false }).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/Hugging Face/i, { exact: false }).length
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(/±750 MB/i, { exact: false })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Tidak ada teks percakapan yang dikirim ke jsDelivr/i, {
        exact: false,
      })
    ).toBeInTheDocument();
  });

  it("links to the local AI lab", () => {
    render(<PrivacyPage />);

    const links = screen.getAllByRole("link", {
      name: /Lab AI lokal|\/labs/i,
    });
    expect(links.some((link) => link.getAttribute("href") === "/labs")).toBe(
      true
    );
  });

  it("does not repeat the old server-provider claim", () => {
    render(<PrivacyPage />);

    expect(
      screen.queryByText(/Pesan diteruskan ke penyedia AI hanya dari server/i)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Kunci API tidak pernah dikirim ke browser/i)
    ).not.toBeInTheDocument();
  });

  it("contains no hotline or phone numbers", () => {
    const { container } = render(<PrivacyPage />);
    const text = container.textContent ?? "";

    expect(text).not.toMatch(/\b119\b/);
    expect(text).not.toMatch(/\b112\b/);
    expect(text).not.toMatch(/(?:\+62|62|0)8\d{2}[\s-]?\d{3,4}[\s-]?\d{3,4}/);
    expect(text).not.toMatch(/\b\d{3,4}[\s-]\d{3,4}[\s-]\d{3,4}\b/);
  });
});
