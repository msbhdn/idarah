import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getSiteUrlFromMatches } from "@/lib/seo";
import {
  EditorialMarkdown,
  parseEditorialMarkdown,
} from "@/modules/publik/editorial/EditorialMarkdown";
import {
  PublicEditorialLayout,
  type PublicEditorialNavItem,
} from "@/modules/publik/editorial/PublicEditorialLayout";
import { buildEditorialPageHead } from "@/modules/publik/seo";
import donateRaw from "@/modules/publik/tentang/donate.md?raw";
import { DonateCommentsSection } from "@/modules/publik/tentang/DonateCommentsSection";
import { getDonatePageDataFn } from "@/modules/publik/tentang/server";

const TENTANG_NAV_ITEMS: readonly PublicEditorialNavItem[] = [
  { to: "/about", id: "about", label: "Tentang Kami" },
  { to: "/donate", id: "donate", label: "Dukung Kami" },
];

const donateDoc = parseEditorialMarkdown(donateRaw);

export const Route = createFileRoute("/donate")({
  head: ({ matches }) =>
    buildEditorialPageHead({
      siteUrl: getSiteUrlFromMatches(matches),
      path: "/donate",
      title: "Dukung Kami - Idarah",
      description: donateDoc.meta.subtitle,
      jsonLdType: "WebPage",
    }),
  loader: () => getDonatePageDataFn(),
  component: DonatePage,
});

function DonatePage() {
  const { saweriaUrl, comments, hasMore, totalCount, turnstileSiteKey } = Route.useLoaderData();

  return (
    <PublicEditorialLayout
      title={donateDoc.meta.title}
      subtitle={donateDoc.meta.subtitle}
      navItems={TENTANG_NAV_ITEMS}
      activeNavId="donate"
      navAriaLabel="Informasi Idarah"
    >
      <EditorialMarkdown sections={donateDoc.sections} />

      <section id="saluran-dukungan" className="space-y-4 border-y border-border py-6">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">Saluran Dukungan</h2>
        {saweriaUrl ? (
          <>
            <p className="text-sm text-muted-foreground">
              Anda dapat menyalurkan dukungan secara langsung melalui halaman Saweria resmi Idarah.
            </p>
            <div>
              <Button
                render={<a href={saweriaUrl} target="_blank" rel="noopener noreferrer" />}
                nativeButton={false}
              >
                Dukung via Saweria
                <ExternalLink className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Tautan dukungan Saweria sedang disiapkan. Terima kasih atas niat baik dan doa Anda untuk
            keberlangsungan Idarah.
          </p>
        )}
      </section>

      <DonateCommentsSection
        initialComments={comments}
        initialHasMore={hasMore}
        initialTotalCount={totalCount}
        turnstileSiteKey={turnstileSiteKey}
      />
    </PublicEditorialLayout>
  );
}
