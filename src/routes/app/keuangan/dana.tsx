import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { DanaKategoriPage } from "@/modules/keuangan/dana/DanaKategoriPage";
import { listFundsAndCategoriesFn } from "@/modules/keuangan/server";

export const Route = createFileRoute("/app/keuangan/dana")({
  beforeLoad: ({ context }) => {
    if (!hasPermission(context.active.role, "finance_master:read")) {
      throw redirect({ to: "/app" });
    }
  },
  loader: async () => listFundsAndCategoriesFn(),
  component: SelfHostDanaRoute,
});

function SelfHostDanaRoute() {
  const data = Route.useLoaderData();
  return (
    <DanaKategoriPage canManage={data.canManage} funds={data.funds} categories={data.categories} />
  );
}
