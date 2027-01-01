import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { transaksiSearchSchema } from "@/modules/keuangan/schemas";
import { getTransactionFormDataFn } from "@/modules/keuangan/server";
import { TransaksiFormPage } from "@/modules/keuangan/transaksi/TransaksiFormPage";

export const Route = createFileRoute("/app/keuangan/transaksi/baru")({
  validateSearch: transaksiSearchSchema,
  beforeLoad: ({ context, search }) => {
    if (!hasPermission(context.active.role, "transaction:create")) {
      throw redirect({ to: "/app/keuangan/transaksi", search });
    }
  },
  loader: async () => getTransactionFormDataFn(),
  component: SelfHostTransaksiCreateRoute,
});

function SelfHostTransaksiCreateRoute() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  return (
    <TransaksiFormPage
      mode="create"
      editing={null}
      editBlockReason={null}
      returnSearch={search}
      accounts={data.accounts}
      funds={data.funds}
      categories={data.categories}
      workPrograms={data.workPrograms}
    />
  );
}
