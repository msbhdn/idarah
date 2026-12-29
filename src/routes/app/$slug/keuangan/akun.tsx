import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { AkunPage } from "@/modules/keuangan/akun/AkunPage";
import { listFinanceAccountsFn } from "@/modules/keuangan/server";

export const Route = createFileRoute("/app/$slug/keuangan/akun")({
  beforeLoad: ({ context, params }) => {
    if (!hasPermission(context.active.role, "finance_master:read")) {
      throw redirect({ to: "/app/$slug", params: { slug: params.slug } });
    }
  },
  loader: async ({ params }) => listFinanceAccountsFn({ data: { slug: params.slug } }),
  component: SaasAkunRoute,
});

function SaasAkunRoute() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  return (
    <AkunPage
      slug={slug}
      canManage={data.canManage}
      accounts={data.accounts}
      activeFunds={data.activeFunds}
    />
  );
}
