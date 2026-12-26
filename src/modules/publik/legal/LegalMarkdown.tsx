import type { ReactNode } from "react";

export interface LegalDocumentMeta {
  title: string;
  subtitle: string;
  version: string;
  lastUpdated: string;
}

export type LegalBlock =
  | { type: "subheading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] };

export interface LegalSection {
  heading: string | null;
  blocks: LegalBlock[];
}

export interface ParsedLegalDocument {
  meta: LegalDocumentMeta;
  sections: LegalSection[];
}

function parseFrontmatter(normalized: string): { meta: LegalDocumentMeta; body: string } {
  const meta: LegalDocumentMeta = {
    title: "",
    subtitle: "",
    version: "",
    lastUpdated: "",
  };

  if (!normalized.startsWith("---\n")) {
    return { meta, body: normalized };
  }

  const endIdx = normalized.indexOf("\n---\n", 4);
  if (endIdx === -1) {
    return { meta, body: normalized };
  }

  const headerLines = normalized.slice(4, endIdx).split("\n");
  for (const line of headerLines) {
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    const value = line.slice(colonIdx + 1).trim();
    if (key === "title") meta.title = value;
    else if (key === "subtitle") meta.subtitle = value;
    else if (key === "version") meta.version = value;
    else if (key === "lastUpdated") meta.lastUpdated = value;
  }

  return { meta, body: normalized.slice(endIdx + 5) };
}

/**
 * Mengurai dokumen legal Markdown ber-frontmatter menjadi metadata dan bagian terstruktur.
 * @param raw Isi mentah file Markdown.
 */
export function parseLegalMarkdown(raw: string): ParsedLegalDocument {
  const normalized = raw.replace(/\r\n/g, "\n");
  const { meta, body } = parseFrontmatter(normalized);
  const lines = body.split("\n");

  const sections: LegalSection[] = [];
  let current: LegalSection | null = null;
  let paragraphLines: string[] = [];
  let listType: "ul" | "ol" | null = null;
  let listItems: string[] = [];

  const ensureSection = () => {
    if (!current) {
      current = { heading: null, blocks: [] };
      sections.push(current);
    }
    return current;
  };

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    ensureSection().blocks.push({ type: "paragraph", text: paragraphLines.join(" ") });
    paragraphLines = [];
  };

  const flushList = () => {
    if (!listType || listItems.length === 0) return;
    ensureSection().blocks.push({ type: listType, items: listItems });
    listType = null;
    listItems = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }

    if (line.startsWith("## ")) {
      flushParagraph();
      flushList();
      current = { heading: line.slice(3).trim(), blocks: [] };
      sections.push(current);
      continue;
    }

    if (line.startsWith("### ")) {
      flushParagraph();
      flushList();
      ensureSection().blocks.push({ type: "subheading", text: line.slice(4).trim() });
      continue;
    }

    if (line.startsWith("- ")) {
      flushParagraph();
      if (listType !== "ul") {
        flushList();
        listType = "ul";
      }
      listItems.push(line.slice(2).trim());
      continue;
    }

    const orderedMatch = /^\d+\.\s+(.*)$/.exec(line);
    if (orderedMatch) {
      flushParagraph();
      if (listType !== "ol") {
        flushList();
        listType = "ol";
      }
      listItems.push((orderedMatch[1] ?? "").trim());
      continue;
    }

    flushList();
    paragraphLines.push(line);
  }

  flushParagraph();
  flushList();

  return { meta, sections };
}

function renderInline(text: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;

  for (const match of text.matchAll(pattern)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      tokens.push(text.slice(lastIndex, idx));
    }
    const raw = match[0];
    if (raw.startsWith("**") && raw.endsWith("**")) {
      tokens.push(<strong key={idx}>{raw.slice(2, -2)}</strong>);
    } else if (raw.startsWith("`") && raw.endsWith("`")) {
      tokens.push(<code key={idx}>{raw.slice(1, -1)}</code>);
    }
    lastIndex = idx + raw.length;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

/** Merender bagian dokumen legal hasil `parseLegalMarkdown` menggunakan elemen React aman. */
export function LegalMarkdown({ sections }: { sections: LegalSection[] }) {
  return (
    <>
      {sections.map((section, sIdx) => (
        <section key={`${section.heading ?? "intro"}-${sIdx}`}>
          {section.heading && <h2>{section.heading}</h2>}
          {section.blocks.map((block, bIdx) => {
            if (block.type === "subheading") {
              return <h3 key={bIdx}>{block.text}</h3>;
            }
            if (block.type === "paragraph") {
              return <p key={bIdx}>{renderInline(block.text)}</p>;
            }
            if (block.type === "ul") {
              return (
                <ul key={bIdx}>
                  {block.items.map((item, iIdx) => (
                    <li key={iIdx}>{renderInline(item)}</li>
                  ))}
                </ul>
              );
            }
            return (
              <ol key={bIdx}>
                {block.items.map((item, iIdx) => (
                  <li key={iIdx}>{renderInline(item)}</li>
                ))}
              </ol>
            );
          })}
        </section>
      ))}
    </>
  );
}
