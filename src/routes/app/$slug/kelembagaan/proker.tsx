import { createFileRoute } from "@tanstack/react-router";
import { ProkerPage } from "@/modules/kelembagaan/proker/ProkerPage";
import { listWorkProgramsFn } from "@/modules/kelembagaan/server";

export const Route = createFileRoute("/app/$slug/kelembagaan/proker")({
  loader: async ({ params }) => listWorkProgramsFn({ data: { slug: params.slug } }),
  component: SaasProkerRoute,
});

function SaasProkerRoute() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  return (
    <ProkerPage
      slug={slug}
      role={data.role}
      canCreate={data.canCreate}
      canApprove={data.canApprove}
      canEditAny={data.canEditAny}
      canEditOwn={data.canEditOwn}
      isDepartmentScoped={data.isDepartmentScoped}
      memberDepartmentId={data.memberDepartmentId}
      periods={data.periods}
      departments={data.departments}
      programs={data.programs}
    />
  );
}
