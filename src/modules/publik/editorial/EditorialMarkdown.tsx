import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export interface EditorialDocumentMeta {
  title: string;
  subtitle: string;
}

export type EditorialBlock =
  | { type: "subheading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] };

export interface EditorialSection {
  id: string;
  heading: string | null;
  blocks: EditorialBlock[];
}

export interface ParsedEditorialDocument {
  meta: EditorialDocumentMeta;
  sections: EditorialSection[];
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

function parseFrontmatter(normalized: string): { meta: EditorialDocumentMeta; body: string } {
  const meta: EditorialDocumentMeta = {
    title: "",
    subtitle: "",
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
  }

  return { meta, body: normalized.slice(endIdx + 5) };
}

/**
 * Mengurai dokumen editorial Markdown ber-frontmatter menjadi metadata dan bagian terstruktur.
 * @param raw Isi mentah file Markdown.
 */
export function parseEditorialMarkdown(raw: string): ParsedEditorialDocument {
  const normalized = raw.replace(/\r\n/g, "\n");
  const { meta, body } = parseFrontmatter(normalized);
  const lines = body.split("\n");

  const sections: EditorialSection[] = [];
  const usedIds = new Set<string>();
  let current: EditorialSection | null = null;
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

/** Memastikan tautan Markdown hanya memakai path internal aman, HTTPS, atau mailto. */
export function isSafeMarkdownHref(href: string): boolean {
  const trimmed = href.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  if (trimmed.startsWith("https://")) return true;
  if (trimmed.startsWith("mailto:")) return true;
  return false;
}

function renderInline(text: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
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
    } else if (raw.startsWith("[")) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(raw);
      if (linkMatch) {
        const label = linkMatch[1] ?? "";
        const href = (linkMatch[2] ?? "").trim();
        if (!isSafeMarkdownHref(href)) {
          tokens.push(label);
        } else if (href.startsWith("/")) {
          tokens.push(
            <Link key={idx} to={href as never}>
              {label}
            </Link>
          );
        } else if (href.startsWith("https://")) {
          tokens.push(
            <a key={idx} href={href} target="_blank" rel="noopener noreferrer">
              {label}
            </a>
          );
        } else {
          tokens.push(
            <a key={idx} href={href}>
              {label}
            </a>
          );
        }
      } else {
        tokens.push(raw);
      }
    }
    lastIndex = idx + raw.length;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

/** Merender bagian editorial hasil `parseEditorialMarkdown` dengan gaya prosa terisolasi. */
export function EditorialMarkdown({
  sections,
  className,
}: {
  sections: readonly EditorialSection[];
  className?: string;
}) {
  return (
    <article
      className={cn(
        "space-y-8 text-sm leading-relaxed text-foreground/90 sm:text-[15px] [&_a]:font-medium [&_a]:text-foreground [&_a]:underline [&_a]:decoration-secondary [&_a]:decoration-2 [&_a]:underline-offset-4 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.875em] [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-foreground [&_h3]:mt-4 [&_h3]:mb-1.5 [&_h3]:font-semibold [&_ol]:mt-2 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5 [&_ol]:text-muted-foreground [&_p+p]:mt-3 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 [&_ul]:text-muted-foreground",
        className
      )}
    >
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
    </article>
  );
}
