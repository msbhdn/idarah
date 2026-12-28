import type { ReactNode } from "react";

export interface LegalDocumentMeta {
  title: string;
  subtitle: string;
  version: string;
}

export type LegalBlock =
  | { type: "subheading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] };

export interface LegalSection {
  id: string;
  heading: string | null;
  blocks: LegalBlock[];
}

export interface ParsedLegalDocument {
  meta: LegalDocumentMeta;
  sections: LegalSection[];
}

const ISO_DATE_VERSION_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const legalVersionDateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * Memformat versi dokumen legal berbasis tanggal `YYYY-MM-DD` menjadi `"Versi <tanggal panjang id-ID>"`.
 * @param version Nilai `version` dari frontmatter dokumen legal.
 */
export function formatLegalVersion(version: string): string {
  const trimmed = version.trim();
  if (!trimmed) return "";

  const match = ISO_DATE_VERSION_RE.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    ) {
      return `Versi ${legalVersionDateFormatter.format(date)}`;
    }
  }

  return `Versi ${trimmed}`;
}

function slugifyHeading(text: string): string {
  const slug = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "bagian";
}

function parseFrontmatter(normalized: string): { meta: LegalDocumentMeta; body: string } {
  const meta: LegalDocumentMeta = {
    title: "",
    subtitle: "",
    version: "",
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
  const usedIds = new Set<string>();
  let current: LegalSection | null = null;
  let paragraphLines: string[] = [];
  let listType: "ul" | "ol" | null = null;
  let listItems: string[] = [];

  const allocateId = (heading: string | null) => {
    const base = heading ? slugifyHeading(heading) : "intro";
    let candidate = base;
    let suffix = 2;
    while (usedIds.has(candidate)) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(candidate);
    return candidate;
  };

  const ensureSection = () => {
    if (!current) {
      current = { id: allocateId(null), heading: null, blocks: [] };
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
      const heading = line.slice(3).trim();
      current = { id: allocateId(heading), heading, blocks: [] };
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
      {sections.map((section) => (
        <section key={section.id} id={section.id} className="scroll-mt-20">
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
