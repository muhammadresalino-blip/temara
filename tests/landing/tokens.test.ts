/**
 * Contrast guards for the design tokens in app/globals.css.
 *
 * axe cannot compute rendered contrast under jsdom, so the token pairs are
 * checked directly against WCAG AA (4.5:1 for normal text).
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8");

function readVars(block: string): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const match of block.matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{3,8})/g)) {
    vars[match[1]] = match[2];
  }
  return vars;
}

function firstBlock(source: string, startIndex: number): string {
  const open = source.indexOf("{", startIndex);
  const close = source.indexOf("}", open);
  return source.slice(open, close);
}

const lightStart = css.indexOf(":root {");
const light = readVars(firstBlock(css, lightStart));

const darkMedia = css.indexOf("@media (prefers-color-scheme: dark)");
const dark = readVars(firstBlock(css, css.indexOf(":root", darkMedia)));

function luminance(hex: string): number {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map(
    (index) => parseInt(value.slice(index, index + 2), 16) / 255
  );
  const [r, g, b] = channels.map((channel) =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string): number {
  const a = luminance(foreground);
  const b = luminance(background);
  const [high, low] = a > b ? [a, b] : [b, a];
  return (high + 0.05) / (low + 0.05);
}

const pairs: Array<[string, string, string]> = [
  ["text", "bg", "--text on --bg"],
  ["text", "surface", "--text on --surface"],
  ["muted", "bg", "--muted on --bg"],
  ["muted", "surface", "--muted on --surface"],
  ["muted", "soft", "--muted on --soft"],
  ["primary", "bg", "--primary on --bg"],
  ["primary", "soft", "--primary on --soft"],
  ["on-primary", "primary", "--on-primary on --primary"],
  ["warn", "surface", "--warn on --surface"],
  ["danger", "surface", "--danger on --surface"],
];

describe("design token contrast (WCAG AA)", () => {
  it("parses both palettes", () => {
    for (const token of ["bg", "surface", "primary", "text", "muted", "soft"]) {
      expect(light[token]).toBeDefined();
      expect(dark[token]).toBeDefined();
    }
  });

  it.each(pairs)("light: %s", (foreground, background, label) => {
    expect(contrast(light[foreground], light[background]), label).toBeGreaterThanOrEqual(4.5);
  });

  it.each(pairs)("dark: %s", (foreground, background, label) => {
    expect(contrast(dark[foreground], dark[background]), label).toBeGreaterThanOrEqual(4.5);
  });
});
