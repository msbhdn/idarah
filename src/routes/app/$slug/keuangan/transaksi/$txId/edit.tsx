import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { transaksiSearchSchema } from "@/modules/keuangan/schemas";
import { getTransactionFormDataFn } from "@/modules/keuangan/server";
import { TransaksiFormPage } from "@/modules/keuangan/transaksi/TransaksiFormPage";

export const Route = createFileRoute("/app/$slug/keuangan/transaksi/$txId/edit")({
  validateSearch: transaksiSearchSchema,
  beforeLoad: ({ context, params, search }) => {
    if (!hasPermission(context.active.role, "transaction:update")) {
      throw redirect({
        to: "/app/$slug/keuangan/transaksi",
        params: { slug: params.slug },
        search,
      });
    }
  },
  loader: async ({ params }) =>
    getTransactionFormDataFn({ data: { slug: params.slug, transactionId: params.txId } }),
  component: SaasTransaksiEditRoute,
});

function SaasTransaksiEditRoute() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  const search = Route.useSearch();
  return (
    <TransaksiFormPage
      slug={slug}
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
