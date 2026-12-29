import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { listTransactionsFn } from "@/modules/keuangan/server";
import { TransaksiPage } from "@/modules/keuangan/transaksi/TransaksiPage";

export const Route = createFileRoute("/app/keuangan/transaksi")({
  beforeLoad: ({ context }) => {
    const role = context.active.role;
    if (
      !hasPermission(role, "transaction:read") &&
      !hasPermission(role, "transaction:read_own_program")
    ) {
      throw redirect({ to: "/app/keuangan/dana" });
    }
  },
  loader: async () => listTransactionsFn(),
  component: SelfHostTransaksiRoute,
});

function SelfHostTransaksiRoute() {
  const data = Route.useLoaderData();
  return (
    <TransaksiPage
      canCreate={data.canCreate}
      canEdit={data.canEdit}
      canVoid={data.canVoid}
      canVerify={data.canVerify}
      isDepartmentScoped={data.isDepartmentScoped}
      transactions={data.transactions}
      accounts={data.accounts}
      funds={data.funds}
      categories={data.categories}
      workPrograms={data.workPrograms}
    />
  );
}
