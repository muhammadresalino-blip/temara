import type { ReactNode } from "react";

/**
 * Tiny, dependency-free Markdown renderer for the static education content.
 * It deliberately supports only the subset used in /content/education:
 * headings, paragraphs, unordered/ordered lists, blockquotes, bold, and links.
 * All text is rendered as React text nodes, so raw HTML in content is never
 * executed.
 */

function isSafeHref(href: string): boolean {
  return (
    href.startsWith("/") ||
    href.startsWith("#") ||
    href.startsWith("https://") ||
    href.startsWith("http://") ||
    href.startsWith("mailto:") ||
    href.startsWith("tel:")
  );
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);

  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`;

    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return <strong key={key}>{token.slice(2, -2)}</strong>;
    }

    const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const [, label, href] = link;
      if (!isSafeHref(href)) return <span key={key}>{label}</span>;
      const external = href.startsWith("http");
      return (
        <a
          key={key}
          href={href}
          className="font-medium text-primary underline"
          {...(external
            ? { target: "_blank", rel: "noopener noreferrer" }
            : {})}
        >
          {label}
        </a>
      );
    }

    return <span key={key}>{token}</span>;
  });
}

export default function Markdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];

  let index = 0;
  let key = 0;

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();

    if (!trimmed) {
      index += 1;
      continue;
    }

    // Headings
    const heading = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2];
      const className =
        level === 1
          ? "mt-8 text-2xl font-semibold text-text"
          : level === 2
            ? "mt-8 text-xl font-semibold text-text"
            : "mt-6 text-lg font-semibold text-text";

      blocks.push(
        <p key={key++} className={className}>
          {renderInline(text, `h-${key}`)}
        </p>
      );
      index += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (index < lines.length && lines[index].trim().startsWith(">")) {
        quoteLines.push(lines[index].trim().replace(/^>\s?/, ""));
        index += 1;
      }
      blocks.push(
        <blockquote
          key={key++}
          className="mt-4 rounded-lg border-l-4 border-primary bg-accent-soft p-4 text-sm text-text"
        >
          {renderInline(quoteLines.join(" "), `q-${key}`)}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (index < lines.length && /^[-*]\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^[-*]\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ul key={key++} className="mt-3 list-disc space-y-1 pl-5 text-text">
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>{renderInline(item, `ul-${key}-${itemIndex}`)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (index < lines.length && /^\d+\.\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^\d+\.\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ol key={key++} className="mt-3 list-decimal space-y-1 pl-5 text-text">
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>{renderInline(item, `ol-${key}-${itemIndex}`)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph: collect until a blank line or the start of another block.
    const paragraph: string[] = [];
    while (index < lines.length) {
      const current = lines[index].trim();
      if (
        !current ||
        /^(#{1,3})\s+/.test(current) ||
        current.startsWith(">") ||
        /^[-*]\s+/.test(current) ||
        /^\d+\.\s+/.test(current)
      ) {
        break;
      }
      paragraph.push(current);
      index += 1;
    }

    blocks.push(
      <p key={key++} className="mt-3 leading-7 text-text">
        {renderInline(paragraph.join(" "), `p-${key}`)}
      </p>
    );
  }

  return <div className="text-sm sm:text-base">{blocks}</div>;
}
