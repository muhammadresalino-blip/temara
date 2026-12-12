// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import axe from "axe-core";
import LandingPage from "@/app/(public)/page";

afterEach(cleanup);

describe("landing page content", () => {
  it("opens without authentication and keeps the tagline", () => {
    render(<LandingPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /Kamu Bisa Mulai dengan Bercerita\./i,
      })
    ).toBeInTheDocument();
  });

  it("keeps the AI disclaimer and the adults notice visible", () => {
    render(<LandingPage />);

    expect(
      screen.getByText(
        /Temara adalah pendamping digital, bukan tenaga kesehatan profesional\./i
      )
    ).toBeInTheDocument();
    expect(screen.getByText(/Untuk orang dewasa\./)).toBeInTheDocument();
    expect(
      screen.getByText(/bukan diagnosis atau pengganti bantuan profesional/i)
    ).toBeInTheDocument();
  });

  it("describes the default server mode without third-party claims", () => {
    render(<LandingPage />);

    expect(screen.getByText(/Diproses di server Temara/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Tidak ada penyedia AI eksternal/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/AI lokal opsional/i)).toBeInTheDocument();
    expect(
      screen.queryByText(/diproses oleh pihak ketiga/i)
    ).not.toBeInTheDocument();
  });

  it("keeps the safety section and the no-monitoring statement", () => {
    render(<LandingPage />);

    expect(
      screen.getByRole("heading", {
        name: /Jika kamu atau orang lain dalam bahaya sekarang/i,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Temara tidak dapat memantau atau menghubungi bantuan atas namamu\./i)
    ).toBeInTheDocument();
  });

  it("contains no hotline or phone numbers", () => {
    const { container } = render(<LandingPage />);
    const text = container.textContent ?? "";

    expect(text).not.toMatch(/\b119\b/);
    expect(text).not.toMatch(/(?:\+62|62|0)8\d{2}[\s-]?\d{3,4}[\s-]?\d{3,4}/);
    expect(text).not.toMatch(/\b\d{3,4}[\s-]\d{3,4}[\s-]\d{3,4}\b/);
  });
});

describe("landing page navigation", () => {
  it("points every 'Mulai konsultasi' CTA to /consultation", () => {
    render(<LandingPage />);

    const ctas = screen.getAllByRole("link", { name: /^Mulai konsultasi$/i });
    expect(ctas.length).toBeGreaterThanOrEqual(3);
    for (const cta of ctas) {
      expect(cta).toHaveAttribute("href", "/consultation");
    }
  });

  it("points 'Baca edukasi' to /education", () => {
    render(<LandingPage />);

    expect(
      screen.getByRole("link", { name: /^Baca edukasi$/i })
    ).toHaveAttribute("href", "/education");
  });

  it("points the privacy link to /privacy", () => {
    render(<LandingPage />);

    const privacyLinks = screen.getAllByRole("link", { name: /^Privasi$/i });
    expect(privacyLinks.length).toBeGreaterThan(0);
    for (const link of privacyLinks) {
      expect(link).toHaveAttribute("href", "/privacy");
    }
  });

  it("links to the local AI lab from the footer", () => {
    render(<LandingPage />);

    expect(
      screen.getByRole("link", { name: /Lab AI lokal \(eksperimental\)/i })
    ).toHaveAttribute("href", "/labs");
  });

  it("links to no external domain", () => {
    const { container } = render(<LandingPage />);

    for (const anchor of Array.from(container.querySelectorAll("a"))) {
      const href = anchor.getAttribute("href") ?? "";
      expect(href.startsWith("http://")).toBe(false);
      expect(href.startsWith("https://")).toBe(false);
      expect(href.startsWith("//")).toBe(false);
    }

    const externalAssets = container.querySelectorAll(
      'img[src^="http"], script[src^="http"], link[href^="http"], iframe[src^="http"]'
    );
    expect(externalAssets).toHaveLength(0);
  });
});

describe("landing page accessibility", () => {
  it("has no serious or critical axe violations", async () => {
    const { container } = render(<LandingPage />);

    const results = await axe.run(container, {
      // jsdom has no layout engine, so axe cannot compute rendered contrast.
      // Contrast is covered separately by tests/landing/tokens.test.ts.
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
