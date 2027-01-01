import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { AkunFormPage } from "@/modules/keuangan/akun/AkunFormPage";
import { getFinanceAccountFormDataFn } from "@/modules/keuangan/server";

export const Route = createFileRoute("/app/$slug/keuangan/akun/baru")({
  beforeLoad: ({ context, params }) => {
    if (!hasPermission(context.active.role, "finance_master:create")) {
      throw redirect({ to: "/app/$slug/keuangan/akun", params: { slug: params.slug } });
    }
  },
  loader: async ({ params }) => getFinanceAccountFormDataFn({ data: { slug: params.slug } }),
  component: SaasAkunCreateRoute,
});

function SaasAkunCreateRoute() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  return (
    <AkunFormPage
      slug={slug}
      mode="create"
      editing={null}
      notFound={false}
      activeFunds={data.activeFunds}
    />
  );
}
