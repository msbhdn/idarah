import { createFileRoute } from "@tanstack/react-router";
import { LegalDocumentLayout } from "@/modules/publik/legal/LegalDocumentLayout";
import { LegalMarkdown, parseLegalMarkdown } from "@/modules/publik/legal/LegalMarkdown";
import privacyRaw from "@/modules/publik/legal/privacy.md?raw";

const privacyDoc = parseLegalMarkdown(privacyRaw);

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [{ title: "Kebijakan Privasi - Idarah" }],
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
      lastUpdated={privacyDoc.meta.lastUpdated}
    >
      <LegalMarkdown sections={privacyDoc.sections} />
    </LegalDocumentLayout>
  );
}
