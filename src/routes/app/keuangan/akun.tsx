import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { AkunPage } from "@/modules/keuangan/akun/AkunPage";
import { listFinanceAccountsFn } from "@/modules/keuangan/server";

export const Route = createFileRoute("/app/keuangan/akun")({
  beforeLoad: ({ context }) => {
    if (!hasPermission(context.active.role, "finance_master:read")) {
      throw redirect({ to: "/app" });
    }
  },
  loader: async () => listFinanceAccountsFn(),
  component: SelfHostAkunRoute,
});

function SelfHostAkunRoute() {
  const data = Route.useLoaderData();
  return (
    <AkunPage canManage={data.canManage} accounts={data.accounts} activeFunds={data.activeFunds} />
  );
}
