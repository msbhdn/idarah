import { createFileRoute } from "@tanstack/react-router";
import { LegalitasPage } from "@/modules/kelembagaan/legalitas/LegalitasPage";
import { listLegalDocumentsFn } from "@/modules/kelembagaan/server";

export const Route = createFileRoute("/app/kelembagaan/legalitas")({
  loader: async () => listLegalDocumentsFn(),
  component: SelfHostLegalitasRoute,
});

function SelfHostLegalitasRoute() {
  const data = Route.useLoaderData();
  return (
    <LegalitasPage
      canCreate={data.canCreate}
      canUpdate={data.canUpdate}
      canDelete={data.canDelete}
      documents={data.documents}
    />
  );
}
