import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { transaksiSearchSchema } from "@/modules/keuangan/schemas";
import { getTransactionFormDataFn } from "@/modules/keuangan/server";
import { TransaksiFormPage } from "@/modules/keuangan/transaksi/TransaksiFormPage";

export const Route = createFileRoute("/app/keuangan/transaksi/$txId/edit")({
  validateSearch: transaksiSearchSchema,
  beforeLoad: ({ context, search }) => {
    if (!hasPermission(context.active.role, "transaction:update")) {
      throw redirect({ to: "/app/keuangan/transaksi", search });
    }
  },
  loader: async ({ params }) => getTransactionFormDataFn({ data: { transactionId: params.txId } }),
  component: SelfHostTransaksiEditRoute,
});

function SelfHostTransaksiEditRoute() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  return (
    <TransaksiFormPage
      mode="edit"
      editing={data.transaction}
      editBlockReason={data.editBlockReason}
      returnSearch={search}
      accounts={data.accounts}
      funds={data.funds}
      categories={data.categories}
      workPrograms={data.workPrograms}
    />
  );
}
