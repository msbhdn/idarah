import { normalizeSiteUrl, toAbsoluteUrl } from "@/lib/seo";

/** Satu entri `<url>` pada dokumen XML sitemap. */
export interface SitemapEntry {
  loc: string;
  lastmod?: string;
}

/** Opsi penyusunan entri sitemap untuk mode `saas` maupun `self-host`. */
export interface BuildSitemapEntriesOptions {
  siteUrl: string;
  selfHost: boolean;
  mosques: ReadonlyArray<{ slug: string; updatedAt: Date | string | null | undefined }>;
  privacyLastmod?: Date | string | null;
  termsLastmod?: Date | string | null;
}

const ROBOTS_DIRECTIVES = [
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
] as const;

const XML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const ISO_PREFIX_REGEX = /^\d{4}-\d{2}-\d{2}/;

function createEntry(loc: string, lastmod?: string): SitemapEntry {
  return lastmod ? { loc, lastmod } : { loc };
}

/** Melakukan escape lima karakter khusus XML pada nilai teks atau atribut. */
export function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => XML_ESCAPE_MAP[ch] ?? ch);
}

/** Memformat tanggal `Date` atau string ISO/`YYYY-MM-DD` menjadi `YYYY-MM-DD` valid. */
export function formatLastmod(value: Date | string | null | undefined): string | undefined {
  if (!value) return undefined;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value.toISOString().slice(0, 10);
  }

  const trimmed = value.trim();
  if (!trimmed || !ISO_PREFIX_REGEX.test(trimmed)) return undefined;

  if (DATE_ONLY_REGEX.test(trimmed)) {
    const parsed = new Date(`${trimmed}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === trimmed
      ? trimmed
      : undefined;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString().slice(0, 10);
}

/** Membentuk isi dokumen `/robots.txt` dengan URL sitemap sesuai origin aplikasi. */
export function buildRobotsTxt(siteUrl: string): string {
  const normalizedSiteUrl = normalizeSiteUrl(siteUrl);
  const lines: string[] = [...ROBOTS_DIRECTIVES];
  if (normalizedSiteUrl) {
    lines.push("", `Sitemap: ${toAbsoluteUrl(normalizedSiteUrl, "/sitemap.xml")}`);
  }
  return `${lines.join("\n")}\n`;
}

/** Menyusun daftar entri `/sitemap.xml` berdasarkan mode deployment dan daftar masjid aktif. */
export function buildSitemapEntries(options: BuildSitemapEntriesOptions): SitemapEntry[] {
  const { siteUrl, selfHost, mosques, privacyLastmod, termsLastmod } = options;
  const privacyDate = formatLastmod(privacyLastmod);
  const termsDate = formatLastmod(termsLastmod);

  if (selfHost) {
    return [
      createEntry(toAbsoluteUrl(siteUrl, "/"), formatLastmod(mosques[0]?.updatedAt)),
      createEntry(toAbsoluteUrl(siteUrl, "/privacy"), privacyDate),
      createEntry(toAbsoluteUrl(siteUrl, "/terms"), termsDate),
    ];
  }

  return [
    createEntry(toAbsoluteUrl(siteUrl, "/")),
    createEntry(toAbsoluteUrl(siteUrl, "/about")),
    createEntry(toAbsoluteUrl(siteUrl, "/donate")),
    createEntry(toAbsoluteUrl(siteUrl, "/privacy"), privacyDate),
    createEntry(toAbsoluteUrl(siteUrl, "/terms"), termsDate),
    ...mosques.map((mosque) =>
      createEntry(
        toAbsoluteUrl(siteUrl, `/${encodeURIComponent(mosque.slug)}`),
        formatLastmod(mosque.updatedAt)
      )
    ),
  ];
}

/** Menyerialisasi daftar entri menjadi dokumen XML sitemap UTF-8 yang valid. */
export function buildSitemapXml(entries: ReadonlyArray<SitemapEntry>): string {
  const urls = entries.map((entry) => {
    const locTag = `<loc>${escapeXml(entry.loc)}</loc>`;
    const lastmodTag = entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : "";
    return `  <url>${locTag}${lastmodTag}</url>`;
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}
