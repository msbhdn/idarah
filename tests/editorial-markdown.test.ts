import { describe, expect, test } from "bun:test";
import {
  isSafeMarkdownHref,
  parseEditorialMarkdown,
} from "@/modules/publik/editorial/EditorialMarkdown";
import aboutRaw from "@/modules/publik/tentang/about.md?raw";
import donateRaw from "@/modules/publik/tentang/donate.md?raw";

describe("parseEditorialMarkdown", () => {
  test("parses frontmatter, sections with unique ids, lists, and CRLF line endings", () => {
    const sample = [
      "---",
      "title: Contoh Halaman",
      "subtitle: Ringkasan contoh halaman publik.",
      "---",
      "",
      "Paragraf pembuka.",
      "",
      "## Misi Kami",
      "",
      "Baris satu",
      "baris dua dengan **tebal**, `kode`, dan [tautan](/donate).",
      "",
      "### Rincian",
      "",
      "- Poin pertama",
      "- Poin kedua",
      "",
      "1. Langkah A",
      "2. Langkah B",
      "",
      "## Misi Kami",
      "",
      "Bagian duplikat.",
    ].join("\r\n");

    const parsed = parseEditorialMarkdown(sample);
    expect(parsed.meta).toEqual({
      title: "Contoh Halaman",
      subtitle: "Ringkasan contoh halaman publik.",
    });
    expect(parsed.sections.length).toBe(3);
    expect(parsed.sections[0]).toEqual({
      id: "intro",
      heading: null,
      blocks: [{ type: "paragraph", text: "Paragraf pembuka." }],
    });
    expect(parsed.sections[1]?.id).toBe("misi-kami");
    expect(parsed.sections[1]?.blocks).toEqual([
      {
        type: "paragraph",
        text: "Baris satu baris dua dengan **tebal**, `kode`, dan [tautan](/donate).",
      },
      { type: "subheading", text: "Rincian" },
      { type: "ul", items: ["Poin pertama", "Poin kedua"] },
      { type: "ol", items: ["Langkah A", "Langkah B"] },
    ]);
    expect(parsed.sections[2]?.id).toBe("misi-kami-2");
  });

  test("parses actual about.md and donate.md documents without forbidden terms", () => {
    for (const raw of [aboutRaw, donateRaw]) {
      expect(raw).not.toContain("\u2014");
      expect(raw).not.toMatch(/\b(?:saas|self[- ]?host|smtp|server email|email server)\b/i);
      const doc = parseEditorialMarkdown(raw);
      expect(doc.meta.title.length).toBeGreaterThan(0);
      expect(doc.meta.subtitle.length).toBeGreaterThan(0);
      expect(doc.sections.length).toBeGreaterThan(0);
    }
  });
});

describe("isSafeMarkdownHref", () => {
  test("accepts safe relative, https, and mailto links", () => {
    expect(isSafeMarkdownHref("/donate")).toBe(true);
    expect(isSafeMarkdownHref("https://github.com/msbhdn/idarah")).toBe(true);
    expect(isSafeMarkdownHref("mailto:kontak@idarah.id")).toBe(true);
  });

  test("rejects unsafe or non-https links", () => {
    expect(isSafeMarkdownHref("javascript:alert(1)")).toBe(false);
    expect(isSafeMarkdownHref("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeMarkdownHref("//evil.com")).toBe(false);
    expect(isSafeMarkdownHref("http://insecure.example")).toBe(false);
  });
});
