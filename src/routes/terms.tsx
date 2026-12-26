import { createFileRoute } from "@tanstack/react-router";
import { LegalDocumentLayout } from "@/modules/publik/legal/LegalDocumentLayout";
import { LegalMarkdown, parseLegalMarkdown } from "@/modules/publik/legal/LegalMarkdown";
import termsRaw from "@/modules/publik/legal/terms.md?raw";

const termsDoc = parseLegalMarkdown(termsRaw);

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [{ title: "Syarat & Ketentuan - Idarah" }],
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
      lastUpdated={termsDoc.meta.lastUpdated}
    >
      <LegalMarkdown sections={termsDoc.sections} />
    </LegalDocumentLayout>
  );
}
