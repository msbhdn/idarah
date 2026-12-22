import { createFileRoute } from "@tanstack/react-router";
import { ProkerPage } from "@/modules/kelembagaan/proker/ProkerPage";
import { listWorkProgramsFn } from "@/modules/kelembagaan/server";

export const Route = createFileRoute("/app/kelembagaan/proker")({
  loader: async () => listWorkProgramsFn(),
  component: SelfHostProkerRoute,
});

function SelfHostProkerRoute() {
  const data = Route.useLoaderData();
  return (
    <ProkerPage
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
