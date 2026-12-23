import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { listPeriodLocksFn } from "@/modules/keuangan/server";
import { TutupBukuPage } from "@/modules/keuangan/tutup-buku/TutupBukuPage";

export const Route = createFileRoute("/app/keuangan/tutup-buku")({
  beforeLoad: ({ context }) => {
    if (!hasPermission(context.active.role, "period_lock:read")) {
      throw redirect({ to: "/app/keuangan/dana" });
    }
  },
  loader: async () => listPeriodLocksFn(),
  component: SelfHostTutupBukuRoute,
});

function SelfHostTutupBukuRoute() {
  const data = Route.useLoaderData();
  return (
    <TutupBukuPage
      canClose={data.canClose}
      canUnlock={data.canUnlock}
      locks={data.locks}
      monthSummaries={data.monthSummaries}
    />
  );
}
