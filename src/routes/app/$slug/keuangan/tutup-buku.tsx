import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { listPeriodLocksFn } from "@/modules/keuangan/server";
import { TutupBukuPage } from "@/modules/keuangan/tutup-buku/TutupBukuPage";

export const Route = createFileRoute("/app/$slug/keuangan/tutup-buku")({
  beforeLoad: ({ context, params }) => {
    if (!hasPermission(context.active.role, "period_lock:read")) {
      throw redirect({ to: "/app/$slug/keuangan/dana", params: { slug: params.slug } });
    }
  },
  loader: async ({ params }) => listPeriodLocksFn({ data: { slug: params.slug } }),
  component: SaasTutupBukuRoute,
});

function SaasTutupBukuRoute() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  return (
    <TutupBukuPage
      slug={slug}
      canClose={data.canClose}
      canUnlock={data.canUnlock}
      locks={data.locks}
      monthSummaries={data.monthSummaries}
    />
  );
}
