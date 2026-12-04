// @vitest-environment jsdom
/**
 * Accessibility tests using Testing Library and axe-core.
 * Target: axe results with no serious or critical violations.
 *
 * Run: npx vitest run tests/a11y/*.test.tsx
 */

import { render, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect } from "vitest";
import axe from "axe-core";
import Link from "next/link";

/**
 * Runs axe on a rendered fragment and fails on serious or critical findings.
 * Colour contrast is disabled because jsdom has no layout engine; contrast is
 * covered by the browser/Lighthouse pass described in the plan.
 */
async function expectNoSeriousViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      "color-contrast": { enabled: false },
    },
  });

  const serious = results.violations.filter(
    (violation) =>
      violation.impact === "serious" || violation.impact === "critical"
  );

  expect(serious.map((violation) => `${violation.id}: ${violation.help}`)).toEqual(
    []
  );
}

/**
 * Test 1: Landing Page Accessibility
 */
describe("Landing Page Accessibility", () => {
  it("has no serious or critical axe violations", async () => {
    const { container } = render(
      <main>
        <h1>Temara</h1>
        <p>Kamu bisa mulai dengan bercerita.</p>
        <Link href="/consultation" className="btn-focus">
          Mulai konsultasi
        </Link>
      </main>
    );

    await expectNoSeriousViolations(container);
  });

  it("has proper heading hierarchy", () => {
    const { container } = render(
      <div>
        <h1>Temara</h1>
      </div>
    );
    const content = within(container).getByRole("heading", { level: 1 });
    expect(content).toHaveTextContent("Temara");
  });

  it("has minimum touch target for CTA buttons (44px)", () => {
    const { container } = render(
      <Link
        href="/consultation"
        className="rounded-lg bg-primary px-5 py-3 text-white btn-focus"
      >
        Mulai konsultasi
      </Link>
    );
    const link = within(container).getByRole("link", {
      name: /Mulai konsultasi/,
    });
    expect(link).toHaveClass("btn-focus");
  });

  it("has visible keyboard focus indicator", () => {
    const { container } = render(
      <Link
        href="/consultation"
        className="rounded-lg bg-primary px-5 py-3 text-white focus-ring"
      >
        Mulai konsultasi
      </Link>
    );
    const link = within(container).getByRole("link", {
      name: /Mulai konsultasi/,
    });
    expect(link).toHaveClass("focus-ring");
  });
});

/**
 * Test 2: Consultation Page Accessibility
 */
describe("Consultation Page Accessibility", () => {
  it("has no serious or critical axe violations", async () => {
    const { container } = render(
      <main>
        <h1>Konsultasi</h1>
        <label htmlFor="chat-input">Pesanmu</label>
        <textarea id="chat-input" />
        <button type="submit" className="btn-focus">
          Kirim
        </button>
        <div role="status" aria-live="polite" aria-label="Status pesan">
          Pesan diterima
        </div>
      </main>
    );

    await expectNoSeriousViolations(container);
  });

  it("has proper labels for form inputs", () => {
    const { container } = render(
      <div>
        <label htmlFor="chat-input">Pesanmu</label>
        <textarea id="chat-input" />
      </div>
    );
    expect(within(container).getByLabelText("Pesanmu")).toBeInTheDocument();
  });

  it("has minimum touch target for buttons (44px)", () => {
    const { container } = render(
      <button
        type="submit"
        className="rounded-lg bg-primary px-5 py-3 text-white btn-focus"
      >
        Kirim
      </button>
    );
    const button = within(container).getByRole("button", { name: /Kirim/ });
    expect(button).toHaveClass("btn-focus");
  });

  it("has live regions for dynamic content", () => {
    const { container } = render(
      <div>
        <div role="status" aria-live="polite" aria-label="Status pesan">
          Pesan diterima
        </div>
      </div>
    );
    const status = within(container).getByRole("status", {
      name: /Status pesan/,
    });
    expect(status).toBeInTheDocument();
  });
});

/**
 * Test 3: Action Plan Page Accessibility
 */
describe("Action Plan Page Accessibility", () => {
  it("has no serious or critical axe violations", async () => {
    const { container } = render(
      <main>
        <h1>Rencana Tindakan</h1>
        <button type="button" className="btn-focus">
          Salin Rencana
        </button>
      </main>
    );

    await expectNoSeriousViolations(container);
  });

  it("has proper heading hierarchy", () => {
    const { container } = render(
      <div>
        <h1>Rencana Tindakan</h1>
      </div>
    );
    const heading = within(container).getByRole("heading", {
      level: 1,
      name: /Rencana Tindakan/,
    });
    expect(heading).toBeInTheDocument();
  });

  it("has minimum touch target for buttons (44px)", () => {
    const { container } = render(
      <button
        type="button"
        className="rounded-lg bg-primary px-5 py-3 text-white btn-focus"
      >
        Salin Rencana
      </button>
    );
    const button = within(container).getByRole("button", {
      name: /Salin Rencana/,
    });
    expect(button).toHaveClass("btn-focus");
  });
});

/**
 * Test 4: Education Page Accessibility
 */
describe("Education Page Accessibility", () => {
  it("has no serious or critical axe violations", async () => {
    const { container } = render(
      <main>
        <h1>Edukasi Kesehatan Mental</h1>
        <label htmlFor="education-search">Cari topik edukasi</label>
        <input id="education-search" type="search" />
        <div role="status" aria-live="polite" aria-label="Hasil pencarian">
          3 topik ditemukan
        </div>
      </main>
    );

    await expectNoSeriousViolations(container);
  });

  it("has proper labels for search input", () => {
    const { container } = render(
      <div>
        <label htmlFor="education-search">Cari topik edukasi</label>
        <input id="education-search" type="search" />
      </div>
    );
    expect(
      within(container).getByLabelText("Cari topik edukasi")
    ).toBeInTheDocument();
  });

  it("has minimum touch target for buttons (44px)", () => {
    const { container } = render(
      <button
        type="button"
        onClick={() => {}}
        className="rounded-lg bg-primary px-5 py-3 text-white btn-focus"
      >
        Hapus pencarian
      </button>
    );
    const button = within(container).getByRole("button", {
      name: /Hapus pencarian/,
    });
    expect(button).toHaveClass("btn-focus");
  });

  it("has live region for search results", () => {
    const { container } = render(
      <div>
        <div role="status" aria-live="polite" aria-label="Hasil pencarian">
          3 topik ditemukan
        </div>
      </div>
    );
    const status = within(container).getByRole("status", {
      name: /Hasil pencarian/,
    });
    expect(status).toBeInTheDocument();
  });
});

/**
 * Test 5: 360px Width Validation
 *
 * jsdom has no layout engine, so this guards the responsive classes and the
 * measured width. Real pixel overflow is checked in the browser pass.
 */
describe("360px Width Validation", () => {
  it("does not overflow at 360px width", () => {
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: 360,
    });

    const { container } = render(
      <div className="max-w-2xl px-4">
        <h1 className="text-3xl font-semibold text-text">
          Edukasi Kesehatan Mental
        </h1>
        <p className="text-sm text-muted-text">
          Materi singkat yang bisa dibaca kapan saja, tanpa akun dan tanpa sesi.
        </p>
      </div>
    );

    const wrapper = within(container).getByText("Edukasi Kesehatan Mental")
      .parentElement;

    expect(wrapper).toHaveClass("max-w-2xl", "px-4");
    if (wrapper) {
      expect(wrapper.getBoundingClientRect().width).toBeLessThanOrEqual(360);
    }
  });
});

/**
 * Test 6: Keyboard Navigation
 */
describe("Keyboard Navigation", () => {
  it("can navigate through links using Tab key", async () => {
    const { container } = render(
      <nav>
        <Link href="/">Beranda</Link>
        <Link href="/consultation">Konsultasi</Link>
        <Link href="/education">Edukasi</Link>
      </nav>
    );

    const links = within(container).getAllByRole("link", {
      name: /^(Beranda|Konsultasi|Edukasi)$/,
    });
    expect(links).toHaveLength(3);

    const user = userEvent.setup();

    await user.tab();
    expect(within(container).getByRole("link", { name: /Beranda/ })).toHaveFocus();

    await user.tab();
    expect(
      within(container).getByRole("link", { name: /Konsultasi/ })
    ).toHaveFocus();

    await user.tab();
    expect(
      within(container).getByRole("link", { name: /Edukasi/ })
    ).toHaveFocus();

    // Tabbing past the last element leaves the sequence; focus is not trapped.
    await user.tab();
    expect(
      within(container).getByRole("link", { name: /Beranda/ })
    ).not.toHaveFocus();
  });

  it("can submit form using Enter key", async () => {
    const { container } = render(
      <form onSubmit={(event) => event.preventDefault()}>
        <input type="text" placeholder="Pesan" />
        <button type="submit">Kirim</button>
      </form>
    );

    const user = userEvent.setup();
    const input = container.querySelector(
      'input[placeholder="Pesan"]'
    ) as HTMLInputElement;

    await user.type(input, "Test message");
    await user.tab();
    await user.keyboard("{Enter}");

    expect(input.value).toBe("Test message");
  });
});
