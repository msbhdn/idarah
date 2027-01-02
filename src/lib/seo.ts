/** Nama resmi platform Idarah untuk metadata SEO. */
export const SITE_NAME = "Idarah";

/** Locale Open Graph default untuk konten berbahasa Indonesia. */
export const SITE_LOCALE = "id_ID";

/** Warna tema utama browser dan web manifest. */
export const THEME_COLOR = "#CC0339";

/** Path asset banner Open Graph default. */
export const DEFAULT_OG_IMAGE_PATH = "/og-idarah.jpeg";

/** Lebar banner Open Graph default dalam piksel. */
export const DEFAULT_OG_IMAGE_WIDTH = 1200;

/** Tinggi banner Open Graph default dalam piksel. */
export const DEFAULT_OG_IMAGE_HEIGHT = 675;

/** Tipe MIME banner Open Graph default. */
export const DEFAULT_OG_IMAGE_TYPE = "image/jpeg";

/** Teks alternatif banner Open Graph default. */
export const DEFAULT_OG_IMAGE_ALT = "Idarah - Tata Kelola Masjid Dengan Prinsip Amanah";

/** Tautan profil resmi organisasi untuk JSON-LD `sameAs`. */
export const ORGANIZATION_SAME_AS = ["https://github.com/msbhdn/idarah"] as const;

/** Alamat email kontak resmi organisasi untuk JSON-LD. */
export const ORGANIZATION_EMAIL = "kontak@idarah.id";

type SeoMetaTag =
  | { title: string }
  | { name: string; content: string }
  | { property: string; content: string };

type SeoLinkTag = { rel: string; href: string };

type SeoScriptTag = { type: "application/ld+json"; children: string };

/** Opsi pembentuk metadata `head()` untuk route TanStack Router. */
export interface SeoHeadOptions {
  title: string;
  description?: string;
  siteUrl?: string;
  path?: string;
  robots?: "index, follow" | "noindex, follow" | "noindex, nofollow";
  includeCanonical?: boolean;
  og?:
    | false
    | {
        type?: "website" | "article";
        image?: string | null;
        imageAlt?: string;
      };
  jsonLd?: Record<string, unknown> | ReadonlyArray<Record<string, unknown>>;
}

const JSON_LD_ESCAPE_MAP: Record<string, string> = {
  "<": "\\u003c",
  ">": "\\u003e",
  "&": "\\u0026",
  "\u2028": "\\u2028",
  "\u2029": "\\u2029",
};

/** Menghapus spasi di tepi dan trailing slash dari URL origin. */
export function normalizeSiteUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

/** Mengubah path relatif menjadi URL absolut berdasarkan origin situs. */
export function toAbsoluteUrl(siteUrl: string, path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const normalizedSiteUrl = normalizeSiteUrl(siteUrl);
  if (!normalizedSiteUrl) {
    return normalizedPath;
  }
  return normalizedPath === "/" ? `${normalizedSiteUrl}/` : `${normalizedSiteUrl}${normalizedPath}`;
}

/** Mengambil dan menormalisasi `siteUrl` dari `loaderData` root route match. */
export function getSiteUrlFromMatches(matches: ReadonlyArray<{ loaderData?: unknown }>): string {
  const loaderData = matches[0]?.loaderData;
  if (
    loaderData &&
    typeof loaderData === "object" &&
    "siteUrl" in loaderData &&
    typeof loaderData.siteUrl === "string"
  ) {
    return normalizeSiteUrl(loaderData.siteUrl);
  }
  return "";
}

/** Menyerialisasi payload JSON-LD dengan escape karakter berbahaya untuk tag `<script>`. */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, (ch) => JSON_LD_ESCAPE_MAP[ch] ?? ch);
}

/** Membentuk objek `{ meta, links, scripts }` siap pakai untuk `Route.head()`. */
export function buildSeoHead(options: SeoHeadOptions): {
  meta: SeoMetaTag[];
  links: SeoLinkTag[];
  scripts: SeoScriptTag[];
} {
  const robots = options.robots ?? "index, follow";
  const includeCanonical = options.includeCanonical ?? robots.startsWith("index");
  const description = options.description?.trim() || "";
  const normalizedSiteUrl = options.siteUrl ? normalizeSiteUrl(options.siteUrl) : "";
  const path = options.path;
  const pageUrl = normalizedSiteUrl && path ? toAbsoluteUrl(normalizedSiteUrl, path) : null;

  const meta: SeoMetaTag[] = [{ title: options.title }];
  if (description) {
    meta.push({ name: "description", content: description });
  }
  meta.push({ name: "robots", content: robots });

  const links: SeoLinkTag[] = [];
  if (includeCanonical && pageUrl) {
    links.push({ rel: "canonical", href: pageUrl });
  }

  if (options.og !== false) {
    const customImage = options.og?.image?.trim() || null;
    const imageUrl = toAbsoluteUrl(normalizedSiteUrl, customImage ?? DEFAULT_OG_IMAGE_PATH);
    const imageAlt =
      options.og?.imageAlt?.trim() || (customImage ? options.title : DEFAULT_OG_IMAGE_ALT);

    meta.push(
      { property: "og:type", content: options.og?.type ?? "website" },
      { property: "og:title", content: options.title }
    );
    if (description) {
      meta.push({ property: "og:description", content: description });
    }
    if (pageUrl) {
      meta.push({ property: "og:url", content: pageUrl });
    }
    meta.push(
      { property: "og:image", content: imageUrl },
      { property: "og:image:alt", content: imageAlt }
    );
    if (!customImage) {
      meta.push(
        { property: "og:image:width", content: String(DEFAULT_OG_IMAGE_WIDTH) },
        { property: "og:image:height", content: String(DEFAULT_OG_IMAGE_HEIGHT) },
        { property: "og:image:type", content: DEFAULT_OG_IMAGE_TYPE }
      );
    }

    meta.push(
      { name: "twitter:card", content: customImage ? "summary" : "summary_large_image" },
      { name: "twitter:title", content: options.title }
    );
    if (description) {
      meta.push({ name: "twitter:description", content: description });
    }
    meta.push(
      { name: "twitter:image", content: imageUrl },
      { name: "twitter:image:alt", content: imageAlt }
    );
  }

  const jsonLdItems = options.jsonLd
    ? Array.isArray(options.jsonLd)
      ? options.jsonLd
      : [options.jsonLd]
    : [];

  const scripts: SeoScriptTag[] = jsonLdItems.map((item) => ({
    type: "application/ld+json",
    children: serializeJsonLd(item),
  }));

  return { meta, links, scripts };
}

/** Membentuk meta description standar untuk halaman publik masjid. */
export function buildMosqueDescription(mosque: { name: string; address: string | null }): string {
  const trimmedAddress = mosque.address?.trim();
  const locationPart = trimmedAddress ? ` di ${trimmedAddress}` : "";
  return `Halaman publik resmi ${mosque.name}${locationPart}. Lihat transparansi keuangan ISAK 35, struktur pengurus DKM, dan program kerja masjid.`;
}

/** Membentuk array JSON-LD Organization, SoftwareApplication, dan FAQPage untuk landing page. */
export function buildLandingJsonLd(
  siteUrl: string,
  faqItems: ReadonlyArray<{ question: string; answer: string }>
): Array<Record<string, unknown>> {
  const homeUrl = toAbsoluteUrl(siteUrl, "/");

  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: SITE_NAME,
      url: homeUrl,
      logo: toAbsoluteUrl(siteUrl, "/apple-touch-icon.png"),
      email: ORGANIZATION_EMAIL,
      sameAs: [...ORGANIZATION_SAME_AS],
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: SITE_NAME,
      url: homeUrl,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: "id",
      description:
        "Platform administrasi DKM gratis dan bebas iklan untuk mengelola kelembagaan, keuangan berbasis ISAK 35, hingga halaman publik jamaah yang transparan.",
      image: toAbsoluteUrl(siteUrl, DEFAULT_OG_IMAGE_PATH),
      offers: { "@type": "Offer", price: "0", priceCurrency: "IDR" },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqItems.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    },
  ];
}

/** Membentuk JSON-LD Mosque untuk halaman publik profil masjid. */
export function buildMosqueJsonLd(options: {
  siteUrl: string;
  path: string;
  name: string;
  description: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  logoUrl: string | null;
}): Record<string, unknown> {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Mosque",
    name: options.name,
    url: toAbsoluteUrl(options.siteUrl, options.path),
    description: options.description,
  };

  const address = options.address?.trim();
  if (address) {
    schema.address = address;
  }

  const phone = options.phone?.trim();
  if (phone) {
    schema.telephone = phone;
  }

  const email = options.email?.trim();
  if (email) {
    schema.email = email;
  }

  const logoUrl = options.logoUrl?.trim();
  if (logoUrl) {
    const absoluteLogo = toAbsoluteUrl(options.siteUrl, logoUrl);
    schema.logo = absoluteLogo;
    schema.image = absoluteLogo;
  } else {
    schema.image = toAbsoluteUrl(options.siteUrl, DEFAULT_OG_IMAGE_PATH);
  }

  return schema;
}

/** Membentuk JSON-LD WebPage atau AboutPage untuk halaman statis publik. */
export function buildWebPageJsonLd(options: {
  siteUrl: string;
  path: string;
  name: string;
  description: string;
  type?: "WebPage" | "AboutPage";
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": options.type ?? "WebPage",
    name: options.name,
    url: toAbsoluteUrl(options.siteUrl, options.path),
    description: options.description,
    inLanguage: "id",
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: toAbsoluteUrl(options.siteUrl, "/") },
  };
}
