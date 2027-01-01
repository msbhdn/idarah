import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { AkunFormPage } from "@/modules/keuangan/akun/AkunFormPage";
import { getFinanceAccountFormDataFn } from "@/modules/keuangan/server";

export const Route = createFileRoute("/app/$slug/keuangan/akun/$akunId/edit")({
  beforeLoad: ({ context, params }) => {
    if (!hasPermission(context.active.role, "finance_master:update")) {
      throw redirect({ to: "/app/$slug/keuangan/akun", params: { slug: params.slug } });
    }
  },
  loader: async ({ params }) =>
    getFinanceAccountFormDataFn({ data: { slug: params.slug, accountId: params.akunId } }),
  component: SaasAkunEditRoute,
});

function SaasAkunEditRoute() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  return (
    <AkunFormPage
      slug={slug}
      mode="edit"
      editing={data.account}
      notFound={data.notFound}
      activeFunds={data.activeFunds}
    />
  );
}
