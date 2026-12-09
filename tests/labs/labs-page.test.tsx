// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import LabsPage from "@/app/labs/page";

afterEach(cleanup);

describe("/labs page", () => {
  it("presents the local AI experiment with an honest scope", () => {
    render(<LabsPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: /AI lokal di browser/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/terpisah dari konsultasi/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/bukan tenaga kesehatan/i)
    ).toBeInTheDocument();
  });

  it("lists only verified education context", () => {
    render(<LabsPage />);

    expect(
      screen.getByText(/Konteks edukasi yang boleh dirujuk model/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Mencari Bantuan/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Higiene Tidur/i })
    ).toHaveAttribute("href", "/education/tidur");
  });

  it("links back to the full consultation", () => {
    render(<LabsPage />);

    const links = screen.getAllByRole("link", { name: /konsultasi/i });
    expect(links.some((link) => link.getAttribute("href") === "/consultation")).toBe(
      true
    );
  });
});

describe("consultation page scope", () => {
  it("no longer embeds the heavy local AI panel", () => {
    const source = readFileSync(
      path.join(process.cwd(), "app", "consultation", "page.tsx"),
      "utf8"
    );

    expect(source).not.toContain("LocalAIPanel");
    expect(source).toContain('href="/labs"');
  });
});
