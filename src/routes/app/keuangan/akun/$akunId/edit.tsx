import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { AkunFormPage } from "@/modules/keuangan/akun/AkunFormPage";
import { getFinanceAccountFormDataFn } from "@/modules/keuangan/server";

export const Route = createFileRoute("/app/keuangan/akun/$akunId/edit")({
  beforeLoad: ({ context }) => {
    if (!hasPermission(context.active.role, "finance_master:update")) {
      throw redirect({ to: "/app/keuangan/akun" });
    }
  },
  loader: async ({ params }) => getFinanceAccountFormDataFn({ data: { accountId: params.akunId } }),
  component: SelfHostAkunEditRoute,
});

function SelfHostAkunEditRoute() {
  const data = Route.useLoaderData();
  return (
    <AkunFormPage
      mode="edit"
      editing={data.account}
      notFound={data.notFound}
      activeFunds={data.activeFunds}
    />
  );
}
