/**
 * Static guards for the landing page: it must stay free of storage, network
 * calls, and third-party origins (PRD.md §10, §12 and the task brief).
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

  it.each(files)("$name performs no network calls", ({ source }) => {
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toMatch(/XMLHttpRequest/);
    expect(source).not.toMatch(/new WebSocket/);
  });

  it.each(files)("$name has no analytics or third-party scripts", ({ source }) => {
    expect(source).not.toMatch(
      /\bgtag\s*\(|googletagmanager\.com|plausible\.io|hotjar\.com|dataLayer|<script/i
    );
  });
});
