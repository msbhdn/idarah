import { createFileRoute } from "@tanstack/react-router";
import { PeriodePage } from "@/modules/kelembagaan/periode/PeriodePage";
import { listBoardPeriodsFn } from "@/modules/kelembagaan/server";

export const Route = createFileRoute("/app/$slug/kelembagaan/periode")({
  loader: async ({ params }) => listBoardPeriodsFn({ data: { slug: params.slug } }),
  component: SaasPeriodeRoute,
});

function SaasPeriodeRoute() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  return (
    <PeriodePage
      slug={slug}
      canEdit={data.canEdit}
      canApprove={data.canApprove}
      periods={data.periods}
      legalDocs={data.legalDocs}
    />
  );
}
