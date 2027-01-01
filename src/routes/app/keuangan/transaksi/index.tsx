import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { transaksiSearchSchema } from "@/modules/keuangan/schemas";
import { listTransactionsFn } from "@/modules/keuangan/server";
import { TransaksiPage } from "@/modules/keuangan/transaksi/TransaksiPage";

export const Route = createFileRoute("/app/keuangan/transaksi/")({
  validateSearch: transaksiSearchSchema,
  beforeLoad: ({ context }) => {
    const role = context.active.role;
    if (
      !hasPermission(role, "transaction:read") &&
      !hasPermission(role, "transaction:read_own_program")
    ) {
      throw redirect({ to: "/app/keuangan/dana" });
    }
  },
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => listTransactionsFn({ data: deps }),
  component: SelfHostTransaksiRoute,
});

function SelfHostTransaksiRoute() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  return (
    <TransaksiPage
      search={search}
      pagination={data.pagination}
      summary={data.summary}
      canCreate={data.canCreate}
      canEdit={data.canEdit}
      canVoid={data.canVoid}
      canVerify={data.canVerify}
      isDepartmentScoped={data.isDepartmentScoped}
      transactions={data.transactions}
      accounts={data.accounts}
      funds={data.funds}
    />
  );
}
