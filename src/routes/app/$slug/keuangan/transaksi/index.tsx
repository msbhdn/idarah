import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { transaksiSearchSchema } from "@/modules/keuangan/schemas";
import { listTransactionsFn } from "@/modules/keuangan/server";
import { TransaksiPage } from "@/modules/keuangan/transaksi/TransaksiPage";

export const Route = createFileRoute("/app/$slug/keuangan/transaksi/")({
  validateSearch: transaksiSearchSchema,
  beforeLoad: ({ context, params }) => {
    const role = context.active.role;
    if (
      !hasPermission(role, "transaction:read") &&
      !hasPermission(role, "transaction:read_own_program")
    ) {
      throw redirect({ to: "/app/$slug/keuangan/dana", params: { slug: params.slug } });
    }
  },
  loaderDeps: ({ search }) => search,
  loader: async ({ params, deps }) => listTransactionsFn({ data: { slug: params.slug, ...deps } }),
  component: SaasTransaksiRoute,
});

function SaasTransaksiRoute() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  const search = Route.useSearch();
  return (
    <TransaksiPage
      slug={slug}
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
