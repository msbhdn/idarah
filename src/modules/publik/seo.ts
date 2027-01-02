import {
  buildLandingJsonLd,
  buildMosqueDescription,
  buildMosqueJsonLd,
  buildSeoHead,
  buildWebPageJsonLd,
} from "@/lib/seo";
import { FAQ_ITEMS } from "@/modules/publik/landing/SaasLandingPage";

/** Judul SEO default untuk landing page SaaS Idarah. */
export const LANDING_TITLE = "Idarah - Tata Kelola & Administrasi Masjid (DKM) Amanah";

/** Deskripsi SEO default untuk landing page SaaS Idarah. */
export const LANDING_DESCRIPTION =
  "Platform administrasi DKM gratis dan bebas iklan untuk mengelola kelembagaan, keuangan berbasis ISAK 35, hingga halaman publik jamaah yang transparan.";

/** Membentuk metadata `head()` untuk landing page SaaS Idarah. */
export function buildLandingHead(siteUrl: string) {
  return buildSeoHead({
    title: LANDING_TITLE,
    description: LANDING_DESCRIPTION,
    siteUrl,
    path: "/",
    robots: "index, follow",
    jsonLd: buildLandingJsonLd(siteUrl, FAQ_ITEMS),
  });
}

/** Membentuk metadata `head()` adaptif untuk halaman publik profil masjid. */
export function buildMosqueHead(
  siteUrl: string,
  path: string,
  mosque: {
    name: string;
    address: string | null;
    phone: string | null;
    email: string | null;
    logoUrl: string | null;
  }
) {
  const description = buildMosqueDescription(mosque);
  return buildSeoHead({
    title: `${mosque.name} - Halaman Publik | Idarah`,
    description,
    siteUrl,
    path,
    robots: "index, follow",
    og: {
      type: "website",
      image: mosque.logoUrl,
      imageAlt: mosque.logoUrl ? `Logo ${mosque.name}` : undefined,
    },
    jsonLd: buildMosqueJsonLd({
      siteUrl,
      path,
      name: mosque.name,
      description,
      address: mosque.address,
      phone: mosque.phone,
      email: mosque.email,
      logoUrl: mosque.logoUrl,
    }),
  });
}

/** Membentuk metadata `head()` untuk halaman profil masjid yang tidak ditemukan. */
export function buildNotFoundMosqueHead() {
  return buildSeoHead({
    title: "Masjid Tidak Ditemukan - Idarah",
    robots: "noindex, nofollow",
    og: false,
  });
}

/** Membentuk metadata `head()` untuk halaman editorial dan legal publik. */
export function buildEditorialPageHead(options: {
  siteUrl: string;
  path: string;
  title: string;
  description: string;
  jsonLdType: "WebPage" | "AboutPage";
}) {
  return buildSeoHead({
    title: options.title,
    description: options.description,
    siteUrl: options.siteUrl,
    path: options.path,
    robots: "index, follow",
    jsonLd: buildWebPageJsonLd({
      siteUrl: options.siteUrl,
      path: options.path,
      name: options.title,
      description: options.description,
      type: options.jsonLdType,
    }),
  });
}
