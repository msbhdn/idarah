import { createFileRoute } from "@tanstack/react-router";
import { LegalitasPage } from "@/modules/kelembagaan/legalitas/LegalitasPage";
import { listLegalDocumentsFn } from "@/modules/kelembagaan/server";

export const Route = createFileRoute("/app/$slug/kelembagaan/legalitas")({
  loader: async ({ params }) => listLegalDocumentsFn({ data: { slug: params.slug } }),
  component: SaasLegalitasRoute,
});

function SaasLegalitasRoute() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  return (
    <LegalitasPage
      slug={slug}
      canCreate={data.canCreate}
      canUpdate={data.canUpdate}
      canDelete={data.canDelete}
      documents={data.documents}
    />
  );
}
