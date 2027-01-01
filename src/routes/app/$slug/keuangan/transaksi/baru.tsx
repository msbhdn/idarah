import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { transaksiSearchSchema } from "@/modules/keuangan/schemas";
import { getTransactionFormDataFn } from "@/modules/keuangan/server";
import { TransaksiFormPage } from "@/modules/keuangan/transaksi/TransaksiFormPage";

export const Route = createFileRoute("/app/$slug/keuangan/transaksi/baru")({
  validateSearch: transaksiSearchSchema,
  beforeLoad: ({ context, params, search }) => {
    if (!hasPermission(context.active.role, "transaction:create")) {
      throw redirect({
        to: "/app/$slug/keuangan/transaksi",
        params: { slug: params.slug },
        search,
      });
    }
  },
  loader: async ({ params }) => getTransactionFormDataFn({ data: { slug: params.slug } }),
  component: SaasTransaksiCreateRoute,
});

function SaasTransaksiCreateRoute() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  const search = Route.useSearch();
  return (
    <TransaksiFormPage
      slug={slug}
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
