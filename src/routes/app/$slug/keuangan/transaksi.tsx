import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { listTransactionsFn } from "@/modules/keuangan/server";
import { TransaksiPage } from "@/modules/keuangan/transaksi/TransaksiPage";

export const Route = createFileRoute("/app/$slug/keuangan/transaksi")({
  beforeLoad: ({ context, params }) => {
    const role = context.active.role;
    if (
      !hasPermission(role, "transaction:read") &&
      !hasPermission(role, "transaction:read_own_program")
    ) {
      throw redirect({ to: "/app/$slug/keuangan/dana", params: { slug: params.slug } });
    }
  },
  loader: async ({ params }) => listTransactionsFn({ data: { slug: params.slug } }),
  component: SaasTransaksiRoute,
});

function SaasTransaksiRoute() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  return (
    <TransaksiPage
      slug={slug}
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
