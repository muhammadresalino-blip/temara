/**
 * Static guards for the landing page: it must stay free of browser storage,
 * third-party origins, and analytics (PRD.md §10, §12 and the task brief).
 *
 * Network access is allowed only as same-origin `/api/*` requests for the
 * interactive chat demo, which reuses the consultation API (anonymous session,
 * rate limit, and safety pipeline). No external origin is ever permitted.
 */

import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const pagePath = path.join(root, "app", "(public)", "page.tsx");
const layoutDir = path.join(root, "components", "layout");

const files = [
  { name: "app/(public)/page.tsx", source: readFileSync(pagePath, "utf8") },
  ...readdirSync(layoutDir)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => ({
      name: `components/layout/${file}`,
      source: readFileSync(path.join(layoutDir, file), "utf8"),
    })),
];

describe("landing page static guards", () => {
  it("covers every landing component", () => {
    expect(files.length).toBeGreaterThanOrEqual(12);
  });

  it.each(files)("$name has no external URLs", ({ source }) => {
    expect(source).not.toMatch(/https?:\/\//);
  });

  it.each(files)("$name uses no browser storage", ({ source }) => {
    expect(source).not.toMatch(/\blocalStorage\b/);
    expect(source).not.toMatch(/\bsessionStorage\b/);
    expect(source).not.toMatch(/document\.cookie/);
  });

  it.each(files)("$name makes no cross-origin network calls", ({ source }) => {
    expect(source).not.toMatch(/\bfetch\s*\(\s*[`"']https?:/);
    expect(source).not.toMatch(/XMLHttpRequest/);
    expect(source).not.toMatch(/new WebSocket/);
  });

  it("keeps every landing fetch same-origin under /api", () => {
    for (const { name, source } of files) {
      const targets = [...source.matchAll(/\bfetch\s*\(\s*([^,\n)]+)/g)].map(
        (match) => match[1].trim()
      );
      for (const target of targets) {
        expect(target, `${name} fetches ${target}`).toMatch(/^[`"']\/api\//);
      }
    }
  });

  it.each(files)("$name has no analytics or third-party scripts", ({ source }) => {
    expect(source).not.toMatch(
      /\bgtag\s*\(|googletagmanager\.com|plausible\.io|hotjar\.com|dataLayer|<script/i
    );
  });
});
