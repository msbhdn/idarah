import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  buildLandingJsonLd,
  buildMosqueDescription,
  buildMosqueJsonLd,
  buildSeoHead,
  buildWebPageJsonLd,
  DEFAULT_OG_IMAGE_ALT,
  DEFAULT_OG_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_PATH,
  DEFAULT_OG_IMAGE_TYPE,
  DEFAULT_OG_IMAGE_WIDTH,
  getSiteUrlFromMatches,
  normalizeSiteUrl,
  ORGANIZATION_EMAIL,
  ORGANIZATION_SAME_AS,
  serializeJsonLd,
  SITE_LOCALE,
  SITE_NAME,
  THEME_COLOR,
  toAbsoluteUrl,
} from "@/lib/seo";

function findMeta(
  meta: ReadonlyArray<Record<string, unknown>>,
  key: "name" | "property",
  value: string
) {
  return meta.find((item) => item[key] === value);
}

describe("seo constants", () => {
  test("matches expected branding and asset constants", () => {
    expect(SITE_NAME).toBe("Idarah");
    expect(SITE_LOCALE).toBe("id_ID");
    expect(THEME_COLOR).toBe("#CC0339");
    expect(DEFAULT_OG_IMAGE_PATH).toBe("/og-idarah.jpeg");
    expect(DEFAULT_OG_IMAGE_WIDTH).toBe(1200);
    expect(DEFAULT_OG_IMAGE_HEIGHT).toBe(675);
    expect(DEFAULT_OG_IMAGE_TYPE).toBe("image/jpeg");
    expect(DEFAULT_OG_IMAGE_ALT).toBe("Idarah - Tata Kelola Masjid Dengan Prinsip Amanah");
    expect(ORGANIZATION_SAME_AS).toEqual(["https://github.com/msbhdn/idarah"]);
    expect(ORGANIZATION_EMAIL).toBe("kontak@idarah.id");
  });
});

describe("normalizeSiteUrl", () => {
  test("trims whitespace and strips trailing slashes", () => {
    expect(normalizeSiteUrl("  https://idarah.id///  ")).toBe("https://idarah.id");
    expect(normalizeSiteUrl("https://idarah.id")).toBe("https://idarah.id");
    expect(normalizeSiteUrl("   ")).toBe("");
    expect(normalizeSiteUrl("///")).toBe("");
  });
});

describe("toAbsoluteUrl", () => {
  test("resolves relative paths, trailing slashes, empty origin, root, and absolute URLs", () => {
    expect(toAbsoluteUrl("https://idarah.id/", "/tentang")).toBe("https://idarah.id/tentang");
    expect(toAbsoluteUrl("https://idarah.id///", "tentang")).toBe("https://idarah.id/tentang");
    expect(toAbsoluteUrl("https://idarah.id/", "/")).toBe("https://idarah.id/");
    expect(toAbsoluteUrl("", "/tentang")).toBe("/tentang");
    expect(toAbsoluteUrl("   ", "al-ikhlas")).toBe("/al-ikhlas");
    expect(toAbsoluteUrl("https://idarah.id", "https://cdn.example.com/logo.png")).toBe(
      "https://cdn.example.com/logo.png"
    );
    expect(toAbsoluteUrl("https://idarah.id", "http://cdn.example.com/logo.png")).toBe(
      "http://cdn.example.com/logo.png"
    );
  });
});

describe("getSiteUrlFromMatches", () => {
  test("extracts and normalizes siteUrl from root match loaderData", () => {
    expect(getSiteUrlFromMatches([{ loaderData: { siteUrl: " https://idarah.id/ " } }])).toBe(
      "https://idarah.id"
    );
    expect(getSiteUrlFromMatches([])).toBe("");
    expect(getSiteUrlFromMatches([{}])).toBe("");
    expect(getSiteUrlFromMatches([{ loaderData: null }])).toBe("");
    expect(getSiteUrlFromMatches([{ loaderData: { siteUrl: 123 } }])).toBe("");
  });
});

describe("serializeJsonLd", () => {
  test("escapes XSS and line separator characters while round-tripping identically", () => {
    const payload = {
      "@context": "https://schema.org",
      name: "Masjid </script><script>alert('x&y')</script>",
      description: "Baris 1\u2028Baris 2\u2029Baris 3",
    };

    const serialized = serializeJsonLd(payload);

    expect(serialized).not.toContain("<");
    expect(serialized).not.toContain(">");
    expect(serialized).not.toContain("&");
    expect(serialized).not.toContain("\u2028");
    expect(serialized).not.toContain("\u2029");
    expect(serialized).toContain("\\u003c/script\\u003e");
    expect(serialized).toContain("\\u0026");
    expect(serialized).toContain("\\u2028");
    expect(serialized).toContain("\\u2029");
    expect(JSON.parse(serialized)).toEqual(payload);
  });
});

describe("buildSeoHead", () => {
  test("emits default OG banner metadata, summary_large_image, canonical, and no twitter:site", () => {
    const head = buildSeoHead({
      title: "Idarah - Platform DKM",
      description: "  Deskripsi landing page.  ",
      siteUrl: "https://idarah.id/",
      path: "/",
    });

    expect(head.meta[0]).toEqual({ title: "Idarah - Platform DKM" });
    expect(findMeta(head.meta, "name", "description")).toEqual({
      name: "description",
      content: "Deskripsi landing page.",
    });
    expect(findMeta(head.meta, "name", "robots")).toEqual({
      name: "robots",
      content: "index, follow",
    });
    expect(head.links).toEqual([{ rel: "canonical", href: "https://idarah.id/" }]);

    expect(findMeta(head.meta, "property", "og:type")?.content).toBe("website");
    expect(findMeta(head.meta, "property", "og:title")?.content).toBe("Idarah - Platform DKM");
    expect(findMeta(head.meta, "property", "og:description")?.content).toBe(
      "Deskripsi landing page."
    );
    expect(findMeta(head.meta, "property", "og:url")?.content).toBe("https://idarah.id/");
    expect(findMeta(head.meta, "property", "og:image")?.content).toBe(
      "https://idarah.id/og-idarah.jpeg"
    );
    expect(findMeta(head.meta, "property", "og:image:alt")?.content).toBe(DEFAULT_OG_IMAGE_ALT);
    expect(findMeta(head.meta, "property", "og:image:width")?.content).toBe("1200");
    expect(findMeta(head.meta, "property", "og:image:height")?.content).toBe("675");
    expect(findMeta(head.meta, "property", "og:image:type")?.content).toBe("image/jpeg");

    expect(findMeta(head.meta, "name", "twitter:card")?.content).toBe("summary_large_image");
    expect(findMeta(head.meta, "name", "twitter:title")?.content).toBe("Idarah - Platform DKM");
    expect(findMeta(head.meta, "name", "twitter:description")?.content).toBe(
      "Deskripsi landing page."
    );
    expect(findMeta(head.meta, "name", "twitter:image")?.content).toBe(
      "https://idarah.id/og-idarah.jpeg"
    );
    expect(findMeta(head.meta, "name", "twitter:image:alt")?.content).toBe(DEFAULT_OG_IMAGE_ALT);
    expect(findMeta(head.meta, "name", "twitter:site")).toBeUndefined();
    expect(head.scripts).toEqual([]);
  });

  test("adapts custom mosque logo with summary card and omits banner dimensions", () => {
    const head = buildSeoHead({
      title: "Masjid Al-Ikhlas - Halaman Publik | Idarah",
      description: "Profil resmi masjid.",
      siteUrl: "https://idarah.id",
      path: "/al-ikhlas",
      og: {
        image: "/api/files/logo.png",
        imageAlt: "Logo Masjid Al-Ikhlas",
      },
    });

    expect(findMeta(head.meta, "property", "og:image")?.content).toBe(
      "https://idarah.id/api/files/logo.png"
    );
    expect(findMeta(head.meta, "property", "og:image:alt")?.content).toBe("Logo Masjid Al-Ikhlas");
    expect(findMeta(head.meta, "property", "og:image:width")).toBeUndefined();
    expect(findMeta(head.meta, "property", "og:image:height")).toBeUndefined();
    expect(findMeta(head.meta, "property", "og:image:type")).toBeUndefined();
    expect(findMeta(head.meta, "name", "twitter:card")?.content).toBe("summary");
    expect(findMeta(head.meta, "name", "twitter:image")?.content).toBe(
      "https://idarah.id/api/files/logo.png"
    );
    expect(findMeta(head.meta, "name", "twitter:image:alt")?.content).toBe("Logo Masjid Al-Ikhlas");
    expect(findMeta(head.meta, "name", "twitter:site")).toBeUndefined();
  });

  test("omits OG and Twitter tags when og is false", () => {
    const head = buildSeoHead({
      title: "Dasbor | Idarah",
      robots: "noindex, nofollow",
      og: false,
    });

    expect(findMeta(head.meta, "name", "robots")?.content).toBe("noindex, nofollow");
    expect(head.links).toEqual([]);
    expect(
      head.meta.filter(
        (m) =>
          ("property" in m && m.property.startsWith("og:")) ||
          ("name" in m && m.name.startsWith("twitter:"))
      )
    ).toEqual([]);
  });

  test("omits canonical by default for noindex, follow while keeping OG metadata", () => {
    const head = buildSeoHead({
      title: "Masuk | Idarah",
      description: "Masuk ke akun Idarah.",
      siteUrl: "https://idarah.id",
      path: "/login",
      robots: "noindex, follow",
    });

    expect(findMeta(head.meta, "name", "robots")?.content).toBe("noindex, follow");
    expect(head.links).toEqual([]);
    expect(findMeta(head.meta, "property", "og:title")?.content).toBe("Masuk | Idarah");
    expect(findMeta(head.meta, "property", "og:url")?.content).toBe("https://idarah.id/login");
  });

  test("emits JSON-LD scripts for single object and array payloads", () => {
    const single = buildSeoHead({
      title: "Tentang | Idarah",
      jsonLd: { "@context": "https://schema.org", "@type": "AboutPage", name: "A<B>" },
    });
    expect(single.scripts).toHaveLength(1);
    expect(single.scripts[0]?.type).toBe("application/ld+json");
    expect(single.scripts[0]?.children).toContain("\\u003cB\\u003e");

    const multi = buildSeoHead({
      title: "Beranda | Idarah",
      jsonLd: [
        { "@type": "Organization", name: "Idarah" },
        { "@type": "FAQPage", mainEntity: [] },
      ],
    });
    expect(multi.scripts).toHaveLength(2);
    expect(multi.scripts.map((s) => JSON.parse(s.children)["@type"])).toEqual([
      "Organization",
      "FAQPage",
    ]);
  });

  test("omits empty description and falls back to title for custom image alt", () => {
    const head = buildSeoHead({
      title: "Judul Halaman",
      description: "   ",
      og: { image: "https://cdn.example.com/custom.webp" },
    });

    expect(findMeta(head.meta, "name", "description")).toBeUndefined();
    expect(findMeta(head.meta, "property", "og:description")).toBeUndefined();
    expect(findMeta(head.meta, "name", "twitter:description")).toBeUndefined();
    expect(findMeta(head.meta, "property", "og:image:alt")?.content).toBe("Judul Halaman");
    expect(findMeta(head.meta, "property", "og:url")).toBeUndefined();
  });
});

describe("buildMosqueDescription", () => {
  test("includes trimmed address when present and omits when absent", () => {
    expect(
      buildMosqueDescription({ name: "Masjid Al-Falah", address: "  Jl. Merdeka No. 1  " })
    ).toBe(
      "Halaman publik resmi Masjid Al-Falah di Jl. Merdeka No. 1. Lihat transparansi keuangan ISAK 35, struktur pengurus DKM, dan program kerja masjid."
    );
    expect(buildMosqueDescription({ name: "Masjid Al-Falah", address: "   " })).toBe(
      "Halaman publik resmi Masjid Al-Falah. Lihat transparansi keuangan ISAK 35, struktur pengurus DKM, dan program kerja masjid."
    );
    expect(buildMosqueDescription({ name: "Masjid Al-Falah", address: null })).toBe(
      "Halaman publik resmi Masjid Al-Falah. Lihat transparansi keuangan ISAK 35, struktur pengurus DKM, dan program kerja masjid."
    );
  });
});

describe("JSON-LD builders", () => {
  test("buildLandingJsonLd returns Organization, SoftwareApplication, and FAQPage", () => {
    const schemas = buildLandingJsonLd("https://idarah.id/", [
      { question: "Apakah gratis?", answer: "Ya, gratis." },
    ]);

    expect(schemas).toHaveLength(3);
    expect(schemas[0]).toEqual({
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Idarah",
      url: "https://idarah.id/",
      logo: "https://idarah.id/apple-touch-icon.png",
      email: "kontak@idarah.id",
      sameAs: ["https://github.com/msbhdn/idarah"],
    });
    expect(schemas[1]).toEqual({
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "Idarah",
      url: "https://idarah.id/",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: "id",
      description:
        "Platform administrasi DKM gratis dan bebas iklan untuk mengelola kelembagaan, keuangan berbasis ISAK 35, hingga halaman publik jamaah yang transparan.",
      image: "https://idarah.id/og-idarah.jpeg",
      offers: { "@type": "Offer", price: "0", priceCurrency: "IDR" },
    });
    expect(schemas[2]).toEqual({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Apakah gratis?",
          acceptedAnswer: { "@type": "Answer", text: "Ya, gratis." },
        },
      ],
    });
  });

  test("buildMosqueJsonLd includes optional fields when provided and falls back cleanly", () => {
    const full = buildMosqueJsonLd({
      siteUrl: "https://idarah.id/",
      path: "/al-ikhlas",
      name: "Masjid Al-Ikhlas",
      description: "Profil resmi",
      address: "Jl. Sudirman 10",
      phone: "08123456789",
      email: "dkm@alikhlas.id",
      logoUrl: "/api/files/logo.png",
    });
    expect(full).toEqual({
      "@context": "https://schema.org",
      "@type": "Mosque",
      name: "Masjid Al-Ikhlas",
      url: "https://idarah.id/al-ikhlas",
      description: "Profil resmi",
      address: "Jl. Sudirman 10",
      telephone: "08123456789",
      email: "dkm@alikhlas.id",
      logo: "https://idarah.id/api/files/logo.png",
      image: "https://idarah.id/api/files/logo.png",
    });

    const minimal = buildMosqueJsonLd({
      siteUrl: "https://idarah.id",
      path: "/",
      name: "Masjid Nur",
      description: "Profil resmi",
      address: "  ",
      phone: null,
      email: "",
      logoUrl: null,
    });
    expect(minimal).toEqual({
      "@context": "https://schema.org",
      "@type": "Mosque",
      name: "Masjid Nur",
      url: "https://idarah.id/",
      description: "Profil resmi",
      image: "https://idarah.id/og-idarah.jpeg",
    });
    expect("logo" in minimal).toBe(false);
    expect("address" in minimal).toBe(false);
    expect("telephone" in minimal).toBe(false);
    expect("email" in minimal).toBe(false);
  });

  test("buildWebPageJsonLd defaults to WebPage and supports AboutPage", () => {
    const webPage = buildWebPageJsonLd({
      siteUrl: "https://idarah.id",
      path: "/privasi",
      name: "Kebijakan Privasi",
      description: "Kebijakan privasi Idarah.",
    });
    expect(webPage).toEqual({
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: "Kebijakan Privasi",
      url: "https://idarah.id/privasi",
      description: "Kebijakan privasi Idarah.",
      inLanguage: "id",
      isPartOf: { "@type": "WebSite", name: "Idarah", url: "https://idarah.id/" },
    });

    const aboutPage = buildWebPageJsonLd({
      siteUrl: "https://idarah.id",
      path: "/tentang",
      name: "Tentang Idarah",
      description: "Tentang platform Idarah.",
      type: "AboutPage",
    });
    expect(aboutPage["@type"]).toBe("AboutPage");
  });
});

describe("public/site.webmanifest", () => {
  test("contains valid web manifest metadata and icons", () => {
    const manifestPath = resolve(import.meta.dir, "../public/site.webmanifest");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));

    expect(manifest).toEqual({
      name: "Idarah - Administrasi DKM",
      short_name: "Idarah",
      description: "Platform administrasi dan tata kelola masjid (DKM) berbasis ISAK 35.",
      start_url: "/",
      display: "standalone",
      background_color: "#ffffff",
      theme_color: "#CC0339",
      lang: "id",
      icons: [
        { src: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
        { src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      ],
    });
  });
});
