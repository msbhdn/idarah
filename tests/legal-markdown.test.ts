import { describe, expect, test } from "bun:test";
import privacyRaw from "@/modules/publik/legal/privacy.md?raw";
import termsRaw from "@/modules/publik/legal/terms.md?raw";
import { formatLegalVersion, parseLegalMarkdown } from "@/modules/publik/legal/LegalMarkdown";

describe("parseLegalMarkdown", () => {
  test("parses frontmatter, sections with unique ids, lists, and CRLF line endings", () => {
    const sample = [
      "---",
      "title: Contoh Legal",
      "subtitle: Ringkasan contoh dokumen.",
      "version: 2027-01-01",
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
      "",
      "## 2. Penutup",
      "",
      "Paragraf duplikat.",
    ].join("\r\n");

    const parsed = parseLegalMarkdown(sample);
    expect(parsed.meta).toEqual({
      title: "Contoh Legal",
      subtitle: "Ringkasan contoh dokumen.",
      version: "2027-01-01",
    });
    expect(parsed.sections.length).toBe(3);
    expect(parsed.sections[0]?.id).toBe("1-pendahuluan");
    expect(parsed.sections[0]?.heading).toBe("1. Pendahuluan");
    expect(parsed.sections[0]?.blocks).toEqual([
      { type: "paragraph", text: "Baris satu baris dua dengan **tebal** dan `kode`." },
      { type: "subheading", text: "Rincian" },
      { type: "ul", items: ["Poin pertama", "Poin kedua"] },
      { type: "ol", items: ["Langkah A", "Langkah B"] },
    ]);
    expect(parsed.sections[1]).toEqual({
      id: "2-penutup",
      heading: "2. Penutup",
      blocks: [{ type: "paragraph", text: "Paragraf akhir." }],
    });
    expect(parsed.sections[2]).toEqual({
      id: "2-penutup-2",
      heading: "2. Penutup",
      blocks: [{ type: "paragraph", text: "Paragraf duplikat." }],
    });
  });

  test("parses actual terms.md and privacy.md documents without forbidden terms", () => {
    for (const raw of [termsRaw, privacyRaw]) {
      expect(raw).not.toContain("\u2014");
      expect(raw).not.toMatch(/\b(?:saas|self[- ]?host|smtp|server email|email server)\b/i);
    }

    const terms = parseLegalMarkdown(termsRaw);
    expect(terms.meta.title.length).toBeGreaterThan(0);
    expect(terms.meta.version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(terms.sections.length).toBe(5);
    expect(new Set(terms.sections.map((section) => section.id)).size).toBe(terms.sections.length);
    for (const section of terms.sections) {
      expect(section.id.length).toBeGreaterThan(0);
    }

    const privacy = parseLegalMarkdown(privacyRaw);
    expect(privacy.meta.title.length).toBeGreaterThan(0);
    expect(privacy.meta.version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(privacy.sections.length).toBe(6);
    expect(new Set(privacy.sections.map((section) => section.id)).size).toBe(
      privacy.sections.length
    );
    for (const section of privacy.sections) {
      expect(section.id.length).toBeGreaterThan(0);
    }
  });
});

describe("formatLegalVersion", () => {
  test("formats valid ISO dates in Indonesian long format", () => {
    expect(formatLegalVersion("2026-12-26")).toBe("Versi 26 Desember 2026");
    expect(formatLegalVersion("2027-01-01")).toBe("Versi 1 Januari 2027");
  });

  test("falls back gracefully for invalid calendar dates, non-dates, and empty strings", () => {
    expect(formatLegalVersion("2026-02-30")).toBe("Versi 2026-02-30");
    expect(formatLegalVersion("1.0.0")).toBe("Versi 1.0.0");
    expect(formatLegalVersion("")).toBe("");
  });
});
