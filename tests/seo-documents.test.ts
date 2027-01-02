import { describe, expect, test } from "bun:test";
import {
  buildRobotsTxt,
  buildSitemapEntries,
  buildSitemapXml,
  escapeXml,
  formatLastmod,
} from "@/lib/seo-documents";

describe("buildRobotsTxt", () => {
  test("outputs exact directives and normalized sitemap URL", () => {
    const output = buildRobotsTxt(" https://idarah.id/// ");
    const lines = output.trimEnd().split("\n");

    expect(output.endsWith("\n")).toBe(true);
    expect(output).toBe(
      [
        "User-agent: *",
        "Allow: /",
        "Allow: /api/files/",
        "Disallow: /app$",
        "Disallow: /app/",
        "Disallow: /invite/",
        "Disallow: /verify-email",
        "Disallow: /change-password",
        "Disallow: /setup",
        "Disallow: /api/auth/",
        "Disallow: /api/keuangan/",
        "Disallow: /api/files/upload",
        "Disallow: /api/files/avatar",
        "",
        "Sitemap: https://idarah.id/sitemap.xml",
        "",
      ].join("\n")
    );
    expect(lines).not.toContain("Disallow: /app");
    expect(lines).not.toContain("Disallow: /login");
    expect(lines).not.toContain("Disallow: /register");
  });

  test("omits Sitemap line and extra blank line when siteUrl is empty", () => {
    for (const emptyUrl of ["", "   ", "///"]) {
      const output = buildRobotsTxt(emptyUrl);
      expect(output.endsWith("\n")).toBe(true);
      expect(output).not.toContain("Sitemap:");
      expect(output).not.toContain("\n\n");
      expect(output).toBe(
        [
          "User-agent: *",
          "Allow: /",
          "Allow: /api/files/",
          "Disallow: /app$",
          "Disallow: /app/",
          "Disallow: /invite/",
          "Disallow: /verify-email",
          "Disallow: /change-password",
          "Disallow: /setup",
          "Disallow: /api/auth/",
          "Disallow: /api/keuangan/",
          "Disallow: /api/files/upload",
          "Disallow: /api/files/avatar",
          "",
        ].join("\n")
      );
    }
  });
});

describe("escapeXml", () => {
  test("escapes all five XML special characters", () => {
    expect(escapeXml(`a & b < c > d " e ' f`)).toBe("a &amp; b &lt; c &gt; d &quot; e &apos; f");
    expect(escapeXml("https://idarah.id/masjid-al-ikhlas")).toBe(
      "https://idarah.id/masjid-al-ikhlas"
    );
  });
});

describe("formatLastmod", () => {
  test("formats valid Date, YYYY-MM-DD, and ISO strings", () => {
    expect(formatLastmod(new Date("2027-01-02T15:30:00.000Z"))).toBe("2027-01-02");
    expect(formatLastmod("2027-01-01")).toBe("2027-01-01");
    expect(formatLastmod(" 2026-12-31 ")).toBe("2026-12-31");
    expect(formatLastmod("2026-08-15T23:59:59+07:00")).toBe("2026-08-15");
  });

  test("returns undefined for invalid, empty, or nullish values", () => {
    expect(formatLastmod(null)).toBeUndefined();
    expect(formatLastmod(undefined)).toBeUndefined();
    expect(formatLastmod("")).toBeUndefined();
    expect(formatLastmod("   ")).toBeUndefined();
    expect(formatLastmod("not-a-date")).toBeUndefined();
    expect(formatLastmod("2027-13-45")).toBeUndefined();
    expect(formatLastmod(new Date("invalid"))).toBeUndefined();
  });
});

describe("buildSitemapEntries and buildSitemapXml", () => {
  test("saas mode includes 5 static routes, legal lastmod, and active mosques", () => {
    const entries = buildSitemapEntries({
      siteUrl: "https://idarah.id/",
      selfHost: false,
      mosques: [
        { slug: "al-ikhlas", updatedAt: new Date("2027-01-02T03:00:00Z") },
        { slug: "nurul-huda", updatedAt: "2026-12-20T10:00:00Z" },
      ],
      privacyLastmod: "2027-01-01",
      termsLastmod: "2026-11-15",
    });

    expect(entries).toEqual([
      { loc: "https://idarah.id/" },
      { loc: "https://idarah.id/about" },
      { loc: "https://idarah.id/donate" },
      { loc: "https://idarah.id/privacy", lastmod: "2027-01-01" },
      { loc: "https://idarah.id/terms", lastmod: "2026-11-15" },
      { loc: "https://idarah.id/al-ikhlas", lastmod: "2027-01-02" },
      { loc: "https://idarah.id/nurul-huda", lastmod: "2026-12-20" },
    ]);

    const xml = buildSitemapXml(entries);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain("<loc>https://idarah.id/</loc>");
    expect(xml).toContain("<loc>https://idarah.id/about</loc>");
    expect(xml).toContain("<loc>https://idarah.id/donate</loc>");
    expect(xml).toContain(
      "<url><loc>https://idarah.id/privacy</loc><lastmod>2027-01-01</lastmod></url>"
    );
    expect(xml).toContain(
      "<url><loc>https://idarah.id/terms</loc><lastmod>2026-11-15</lastmod></url>"
    );
    expect(xml).toContain(
      "<url><loc>https://idarah.id/al-ikhlas</loc><lastmod>2027-01-02</lastmod></url>"
    );
    expect(xml.endsWith("</urlset>\n")).toBe(true);
  });

  test("self-host mode includes only /, /privacy, /terms with mosque updatedAt on /", () => {
    const entriesWithMosque = buildSitemapEntries({
      siteUrl: "https://masjid.example.org",
      selfHost: true,
      mosques: [{ slug: "al-falah", updatedAt: new Date("2027-01-02T08:00:00Z") }],
      privacyLastmod: "2027-01-01",
      termsLastmod: "2027-01-01",
    });

    expect(entriesWithMosque).toEqual([
      { loc: "https://masjid.example.org/", lastmod: "2027-01-02" },
      { loc: "https://masjid.example.org/privacy", lastmod: "2027-01-01" },
      { loc: "https://masjid.example.org/terms", lastmod: "2027-01-01" },
    ]);

    const entriesEmpty = buildSitemapEntries({
      siteUrl: "https://masjid.example.org",
      selfHost: true,
      mosques: [],
      privacyLastmod: "2027-01-01",
      termsLastmod: "2027-01-01",
    });

    expect(entriesEmpty).toEqual([
      { loc: "https://masjid.example.org/" },
      { loc: "https://masjid.example.org/privacy", lastmod: "2027-01-01" },
      { loc: "https://masjid.example.org/terms", lastmod: "2027-01-01" },
    ]);
  });

  test("buildSitemapXml escapes XML special characters in loc and lastmod", () => {
    const xml = buildSitemapXml([
      {
        loc: `https://idarah.id/search?a=1&b="2"<x>'y'`,
        lastmod: "2027-01-02",
      },
    ]);

    expect(xml).toContain(
      "<loc>https://idarah.id/search?a=1&amp;b=&quot;2&quot;&lt;x&gt;&apos;y&apos;</loc>"
    );
  });

  test("buildSitemapEntries encodes special characters in mosque slugs", () => {
    const entries = buildSitemapEntries({
      siteUrl: "https://idarah.id",
      selfHost: false,
      mosques: [{ slug: "al&ikhlas", updatedAt: null }],
    });

    const mosqueEntry = entries[entries.length - 1];
    expect(mosqueEntry).toEqual({ loc: "https://idarah.id/al%26ikhlas" });
  });
});
