import { createFileRoute } from "@tanstack/react-router";
import { getSiteUrlFromMatches } from "@/lib/seo";
import { LegalDocumentLayout } from "@/modules/publik/legal/LegalDocumentLayout";
import { LegalMarkdown, parseLegalMarkdown } from "@/modules/publik/legal/LegalMarkdown";
import termsRaw from "@/modules/publik/legal/terms.md?raw";
import { buildEditorialPageHead } from "@/modules/publik/seo";

const termsDoc = parseLegalMarkdown(termsRaw);

export const Route = createFileRoute("/terms")({
  head: ({ matches }) =>
    buildEditorialPageHead({
      siteUrl: getSiteUrlFromMatches(matches),
      path: "/terms",
      title: "Syarat & Ketentuan - Idarah",
      description: termsDoc.meta.subtitle,
      jsonLdType: "WebPage",
    }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <LegalDocumentLayout
      activeDoc="terms"
      title={termsDoc.meta.title}
      subtitle={termsDoc.meta.subtitle}
      version={termsDoc.meta.version}
      sections={termsDoc.sections}
    >
      <LegalMarkdown sections={termsDoc.sections} />
    </LegalDocumentLayout>
  );
}
