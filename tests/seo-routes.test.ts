import { describe, expect, test } from "bun:test";
import { buildSeoHead, getSiteUrlFromMatches } from "@/lib/seo";
import { FAQ_ITEMS } from "@/modules/publik/landing/SaasLandingPage";
import {
  buildEditorialPageHead,
  buildLandingHead,
  buildMosqueHead,
  buildNotFoundMosqueHead,
  LANDING_DESCRIPTION,
  LANDING_TITLE,
} from "@/modules/publik/seo";

function findMeta(
  meta: ReadonlyArray<Record<string, unknown>>,
  key: "name" | "property",
  value: string
) {
  return meta.find((item) => item[key] === value);
}

describe("buildLandingHead", () => {
  test("builds title, canonical, default OG banner, and 3 JSON-LD blocks with all 5 FAQ items", () => {
    const head = buildLandingHead("https://idarah.id/");

    expect(head.meta[0]).toEqual({ title: LANDING_TITLE });
    expect(LANDING_TITLE).toBe("Idarah - Tata Kelola & Administrasi Masjid (DKM) Amanah");
    expect(findMeta(head.meta, "name", "description")?.content).toBe(LANDING_DESCRIPTION);
    expect(findMeta(head.meta, "name", "robots")?.content).toBe("index, follow");
    expect(head.links).toEqual([{ rel: "canonical", href: "https://idarah.id/" }]);

    expect(findMeta(head.meta, "property", "og:image")?.content).toBe(
      "https://idarah.id/og-idarah.jpeg"
    );
    expect(findMeta(head.meta, "property", "og:image:width")?.content).toBe("1200");
    expect(findMeta(head.meta, "property", "og:image:height")?.content).toBe("675");
    expect(findMeta(head.meta, "property", "og:image:type")?.content).toBe("image/jpeg");
    expect(findMeta(head.meta, "name", "twitter:card")?.content).toBe("summary_large_image");
    expect(findMeta(head.meta, "name", "twitter:site")).toBeUndefined();

    expect(head.scripts).toHaveLength(3);
    const jsonLd = head.scripts.map((s) => JSON.parse(s.children));
    expect(jsonLd.map((entry) => entry["@type"])).toEqual([
      "Organization",
      "SoftwareApplication",
      "FAQPage",
    ]);

    const faqSchema = jsonLd[2];
    expect(FAQ_ITEMS).toHaveLength(5);
    expect(faqSchema.mainEntity).toHaveLength(5);
    expect(faqSchema.mainEntity.map((q: { name: string }) => q.name)).toEqual(
      FAQ_ITEMS.map((item) => item.question)
    );
  });
});

describe("buildMosqueHead", () => {
  test("uses summary card, logo URL without dimensions, and Mosque JSON-LD when logo exists", () => {
    const head = buildMosqueHead("https://idarah.id/", "/al-ikhlas", {
      name: "Masjid Al-Ikhlas",
      address: "Jl. Sudirman No. 10",
      phone: "08123456789",
      email: "dkm@alikhlas.id",
      logoUrl: "/api/files/logo-123",
    });

    expect(head.meta[0]).toEqual({ title: "Masjid Al-Ikhlas - Halaman Publik | Idarah" });
    expect(findMeta(head.meta, "name", "robots")?.content).toBe("index, follow");
    expect(head.links).toEqual([{ rel: "canonical", href: "https://idarah.id/al-ikhlas" }]);

    expect(findMeta(head.meta, "property", "og:type")?.content).toBe("website");
    expect(findMeta(head.meta, "property", "og:image")?.content).toBe(
      "https://idarah.id/api/files/logo-123"
    );
    expect(findMeta(head.meta, "property", "og:image:alt")?.content).toBe("Logo Masjid Al-Ikhlas");
    expect(findMeta(head.meta, "property", "og:image:width")).toBeUndefined();
    expect(findMeta(head.meta, "property", "og:image:height")).toBeUndefined();
    expect(findMeta(head.meta, "property", "og:image:type")).toBeUndefined();
    expect(findMeta(head.meta, "name", "twitter:card")?.content).toBe("summary");

    expect(head.scripts).toHaveLength(1);
    const schema = JSON.parse(head.scripts[0]!.children);
    expect(schema["@type"]).toBe("Mosque");
    expect(schema.name).toBe("Masjid Al-Ikhlas");
    expect(schema.url).toBe("https://idarah.id/al-ikhlas");
    expect(schema.address).toBe("Jl. Sudirman No. 10");
    expect(schema.telephone).toBe("08123456789");
    expect(schema.email).toBe("dkm@alikhlas.id");
    expect(schema.logo).toBe("https://idarah.id/api/files/logo-123");
    expect(schema.image).toBe("https://idarah.id/api/files/logo-123");
  });

  test("falls back to default OG banner, summary_large_image, and omits null fields without logo", () => {
    const head = buildMosqueHead("https://idarah.id", "/", {
      name: "Masjid Nurul Iman",
      address: null,
      phone: null,
      email: null,
      logoUrl: null,
    });

    expect(head.meta[0]).toEqual({ title: "Masjid Nurul Iman - Halaman Publik | Idarah" });
    expect(head.links).toEqual([{ rel: "canonical", href: "https://idarah.id/" }]);

    expect(findMeta(head.meta, "property", "og:image")?.content).toBe(
      "https://idarah.id/og-idarah.jpeg"
    );
    expect(findMeta(head.meta, "property", "og:image:width")?.content).toBe("1200");
    expect(findMeta(head.meta, "property", "og:image:height")?.content).toBe("675");
    expect(findMeta(head.meta, "property", "og:image:type")?.content).toBe("image/jpeg");
    expect(findMeta(head.meta, "name", "twitter:card")?.content).toBe("summary_large_image");

    expect(head.scripts).toHaveLength(1);
    const schema = JSON.parse(head.scripts[0]!.children);
    expect(schema["@type"]).toBe("Mosque");
    expect(schema.image).toBe("https://idarah.id/og-idarah.jpeg");
    expect("logo" in schema).toBe(false);
    expect("address" in schema).toBe(false);
    expect("telephone" in schema).toBe(false);
    expect("email" in schema).toBe(false);
  });
});

describe("buildNotFoundMosqueHead", () => {
  test("sets noindex, nofollow without canonical, OG, Twitter, or JSON-LD", () => {
    const head = buildNotFoundMosqueHead();

    expect(head.meta[0]).toEqual({ title: "Masjid Tidak Ditemukan - Idarah" });
    expect(findMeta(head.meta, "name", "robots")?.content).toBe("noindex, nofollow");
    expect(head.links).toEqual([]);
    expect(head.scripts).toEqual([]);
    expect(
      head.meta.filter(
        (m) =>
          ("property" in m && m.property.startsWith("og:")) ||
          ("name" in m && m.name.startsWith("twitter:"))
      )
    ).toEqual([]);
  });
});

describe("buildEditorialPageHead", () => {
  test("builds AboutPage metadata for /about", () => {
    const head = buildEditorialPageHead({
      siteUrl: "https://idarah.id",
      path: "/about",
      title: "Tentang Kami - Idarah",
      description: "Mengenal Idarah.",
      jsonLdType: "AboutPage",
    });

    expect(head.meta[0]).toEqual({ title: "Tentang Kami - Idarah" });
    expect(findMeta(head.meta, "name", "description")?.content).toBe("Mengenal Idarah.");
    expect(findMeta(head.meta, "name", "robots")?.content).toBe("index, follow");
    expect(head.links).toEqual([{ rel: "canonical", href: "https://idarah.id/about" }]);
    expect(findMeta(head.meta, "property", "og:image")?.content).toBe(
      "https://idarah.id/og-idarah.jpeg"
    );
    expect(findMeta(head.meta, "name", "twitter:card")?.content).toBe("summary_large_image");

    expect(head.scripts).toHaveLength(1);
    const schema = JSON.parse(head.scripts[0]!.children);
    expect(schema["@type"]).toBe("AboutPage");
    expect(schema.url).toBe("https://idarah.id/about");
  });

  test("builds WebPage metadata for /privacy", () => {
    const head = buildEditorialPageHead({
      siteUrl: "https://idarah.id",
      path: "/privacy",
      title: "Kebijakan Privasi - Idarah",
      description: "Kebijakan privasi Idarah.",
      jsonLdType: "WebPage",
    });

    expect(head.meta[0]).toEqual({ title: "Kebijakan Privasi - Idarah" });
    expect(head.links).toEqual([{ rel: "canonical", href: "https://idarah.id/privacy" }]);
    expect(head.scripts).toHaveLength(1);
    const schema = JSON.parse(head.scripts[0]!.children);
    expect(schema["@type"]).toBe("WebPage");
    expect(schema.url).toBe("https://idarah.id/privacy");
  });
});

describe("auth route heads", () => {
  const siteUrl = getSiteUrlFromMatches([{ loaderData: { siteUrl: "https://idarah.id/" } }]);

  test.each([
    {
      path: "/login",
      title: "Masuk Pengurus - Idarah",
      description:
        "Masuk ke dashboard pengurus DKM Idarah untuk mengelola kelembagaan dan keuangan masjid secara amanah.",
    },
    {
      path: "/register",
      title: "Daftar Masjid - Idarah",
      description:
        "Daftarkan ruang kerja DKM masjid Anda secara gratis di Idarah dan mulai kelola keuangan ISAK 35 serta transparansi jamaah.",
    },
  ])(
    "$path sets noindex, follow, keeps OG metadata, and omits canonical",
    ({ path, title, description }) => {
      const head = buildSeoHead({
        title,
        description,
        siteUrl,
        path,
        robots: "noindex, follow",
      });

      expect(head.meta[0]).toEqual({ title });
      expect(findMeta(head.meta, "name", "description")?.content).toBe(description);
      expect(findMeta(head.meta, "name", "robots")?.content).toBe("noindex, follow");
      expect(head.links).toEqual([]);
      expect(head.scripts).toEqual([]);

      expect(findMeta(head.meta, "property", "og:type")?.content).toBe("website");
      expect(findMeta(head.meta, "property", "og:title")?.content).toBe(title);
      expect(findMeta(head.meta, "property", "og:description")?.content).toBe(description);
      expect(findMeta(head.meta, "property", "og:url")?.content).toBe(`https://idarah.id${path}`);
      expect(findMeta(head.meta, "property", "og:image")?.content).toBe(
        "https://idarah.id/og-idarah.jpeg"
      );
      expect(findMeta(head.meta, "name", "twitter:card")?.content).toBe("summary_large_image");
    }
  );
});

describe("private route heads", () => {
  test.each([
    { route: "/app", title: "Dashboard - Idarah" },
    { route: "/setup", title: "Setup Awal - Idarah" },
    { route: "/verify-email", title: "Verifikasi Email - Idarah" },
    { route: "/invite/$token", title: "Undangan Pengurus - Idarah" },
    { route: "/change-password", title: "Ganti Kata Sandi - Idarah" },
  ])("$route sets noindex, nofollow without OG, Twitter, canonical, or JSON-LD", ({ title }) => {
    const head = buildSeoHead({
      title,
      robots: "noindex, nofollow",
      og: false,
    });

    expect(head.meta[0]).toEqual({ title });
    expect(findMeta(head.meta, "name", "robots")?.content).toBe("noindex, nofollow");
    expect(head.links).toEqual([]);
    expect(head.scripts).toEqual([]);
    expect(
      head.meta.filter(
        (m) =>
          ("property" in m && m.property.startsWith("og:")) ||
          ("name" in m && m.name.startsWith("twitter:"))
      )
    ).toEqual([]);
  });
});
