import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { DanaKategoriPage } from "@/modules/keuangan/dana/DanaKategoriPage";
import { listFundsAndCategoriesFn } from "@/modules/keuangan/server";

export const Route = createFileRoute("/app/$slug/keuangan/dana")({
  beforeLoad: ({ context, params }) => {
    if (!hasPermission(context.active.role, "finance_master:read")) {
      throw redirect({ to: "/app/$slug", params: { slug: params.slug } });
    }
  },
  loader: async ({ params }) => listFundsAndCategoriesFn({ data: { slug: params.slug } }),
  component: SaasDanaRoute,
});

function SaasDanaRoute() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  return (
    <DanaKategoriPage
      slug={slug}
      canManage={data.canManage}
      funds={data.funds}
      categories={data.categories}
    />
  );
}
