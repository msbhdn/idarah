import { createFileRoute } from "@tanstack/react-router";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db/index";
import { mosques } from "@/db/schema/core";
import { getSiteUrl, isSelfHost } from "@/lib/env";
import { buildSitemapEntries, buildSitemapXml } from "@/lib/seo-documents";
import { parseLegalMarkdown } from "@/modules/publik/legal/LegalMarkdown";
import privacyRaw from "@/modules/publik/legal/privacy.md?raw";
import termsRaw from "@/modules/publik/legal/terms.md?raw";

const privacyDoc = parseLegalMarkdown(privacyRaw);
const termsDoc = parseLegalMarkdown(termsRaw);

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const siteUrl = getSiteUrl();
        const selfHost = isSelfHost();
        const db = getDb();

        const query = db
          .select({ slug: mosques.slug, updatedAt: mosques.updatedAt })
          .from(mosques)
          .where(eq(mosques.isActive, true))
          .orderBy(desc(mosques.updatedAt));

        const activeMosques = selfHost ? await query.limit(1) : await query;
        const entries = buildSitemapEntries({
          siteUrl,
          selfHost,
          mosques: activeMosques,
          privacyLastmod: privacyDoc.meta.version,
          termsLastmod: termsDoc.meta.version,
        });

        return new Response(buildSitemapXml(entries), {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
