import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { getStrukturDataFn } from "@/modules/kelembagaan/server";
import { StrukturPage } from "@/modules/kelembagaan/StrukturPage";

const searchSchema = z.object({
  periodId: z.string().uuid().optional(),
});

export const Route = createFileRoute("/app/$slug/kelembagaan/struktur")({
  validateSearch: (search) => {
    const parsed = searchSchema.safeParse(search);
    return parsed.success ? parsed.data : {};
  },
  loaderDeps: ({ search }) => ({ periodId: search.periodId }),
  loader: async ({ params, deps }) =>
    getStrukturDataFn({ data: { slug: params.slug, periodId: deps.periodId } }),
  component: SaasStrukturRoute,
});

function SaasStrukturRoute() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  return (
    <StrukturPage
      slug={slug}
      canEdit={data.canEdit}
      departments={data.departments}
      periods={data.periods}
      selectedPeriodId={data.selectedPeriodId}
      positions={data.positions}
      activeMembers={data.activeMembers}
    />
  );
}
