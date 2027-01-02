import { createFileRoute } from "@tanstack/react-router";
import { getSiteUrlFromMatches } from "@/lib/seo";
import { LegalDocumentLayout } from "@/modules/publik/legal/LegalDocumentLayout";
import { LegalMarkdown, parseLegalMarkdown } from "@/modules/publik/legal/LegalMarkdown";
import privacyRaw from "@/modules/publik/legal/privacy.md?raw";
import { buildEditorialPageHead } from "@/modules/publik/seo";

const privacyDoc = parseLegalMarkdown(privacyRaw);

export const Route = createFileRoute("/privacy")({
  head: ({ matches }) =>
    buildEditorialPageHead({
      siteUrl: getSiteUrlFromMatches(matches),
      path: "/privacy",
      title: "Kebijakan Privasi - Idarah",
      description: privacyDoc.meta.subtitle,
      jsonLdType: "WebPage",
    }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <LegalDocumentLayout
      activeDoc="privacy"
      title={privacyDoc.meta.title}
      subtitle={privacyDoc.meta.subtitle}
      version={privacyDoc.meta.version}
      sections={privacyDoc.sections}
    >
      <LegalMarkdown sections={privacyDoc.sections} />
    </LegalDocumentLayout>
  );
}
