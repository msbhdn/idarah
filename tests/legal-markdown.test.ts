import { describe, expect, test } from "bun:test";
import privacyRaw from "@/modules/publik/legal/privacy.md?raw";
import termsRaw from "@/modules/publik/legal/terms.md?raw";
import { parseLegalMarkdown } from "@/modules/publik/legal/LegalMarkdown";

describe("parseLegalMarkdown", () => {
  test("parses frontmatter, sections, lists, and CRLF line endings", () => {
    const sample = [
      "---",
      "title: Contoh Legal",
      "subtitle: Ringkasan contoh dokumen.",
      "version: 2.1.0",
      "lastUpdated: 1 Januari 2027",
      "---",
      "",
      "## 1. Pendahuluan",
      "",
      "Baris satu",
      "baris dua dengan **tebal** dan `kode`.",
      "",
      "### Rincian",
      "",
      "- Poin pertama",
      "- Poin kedua",
      "",
      "1. Langkah A",
      "2. Langkah B",
      "",
      "## 2. Penutup",
      "",
      "Paragraf akhir.",
    ].join("\r\n");

    const parsed = parseLegalMarkdown(sample);
    expect(parsed.meta).toEqual({
      title: "Contoh Legal",
      subtitle: "Ringkasan contoh dokumen.",
      version: "2.1.0",
      lastUpdated: "1 Januari 2027",
    });
    expect(parsed.sections.length).toBe(2);
    expect(parsed.sections[0]?.heading).toBe("1. Pendahuluan");
    expect(parsed.sections[0]?.blocks).toEqual([
      { type: "paragraph", text: "Baris satu baris dua dengan **tebal** dan `kode`." },
      { type: "subheading", text: "Rincian" },
      { type: "ul", items: ["Poin pertama", "Poin kedua"] },
      { type: "ol", items: ["Langkah A", "Langkah B"] },
    ]);
    expect(parsed.sections[1]).toEqual({
      heading: "2. Penutup",
      blocks: [{ type: "paragraph", text: "Paragraf akhir." }],
    });
  });

  test("parses actual terms.md and privacy.md documents", () => {
    const terms = parseLegalMarkdown(termsRaw);
    expect(terms.meta.title.length).toBeGreaterThan(0);
    expect(terms.meta.version.length).toBeGreaterThan(0);
    expect(terms.meta.lastUpdated.length).toBeGreaterThan(0);
    expect(terms.sections.length).toBe(5);

    const privacy = parseLegalMarkdown(privacyRaw);
    expect(privacy.meta.title.length).toBeGreaterThan(0);
    expect(privacy.meta.version.length).toBeGreaterThan(0);
    expect(privacy.meta.lastUpdated.length).toBeGreaterThan(0);
    expect(privacy.sections.length).toBe(6);
  });
});
