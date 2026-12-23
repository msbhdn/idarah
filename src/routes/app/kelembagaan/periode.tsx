import { createFileRoute } from "@tanstack/react-router";
import { PeriodePage } from "@/modules/kelembagaan/periode/PeriodePage";
import { listBoardPeriodsFn } from "@/modules/kelembagaan/server";

export const Route = createFileRoute("/app/kelembagaan/periode")({
  loader: async () => listBoardPeriodsFn(),
  component: SelfHostPeriodeRoute,
});

function SelfHostPeriodeRoute() {
  const data = Route.useLoaderData();
  return (
    <PeriodePage
      canEdit={data.canEdit}
      canApprove={data.canApprove}
      periods={data.periods}
      legalDocs={data.legalDocs}
    />
  );
}
