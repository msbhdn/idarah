import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasPermission } from "@/lib/rbac";
import { AkunFormPage } from "@/modules/keuangan/akun/AkunFormPage";
import { getFinanceAccountFormDataFn } from "@/modules/keuangan/server";

export const Route = createFileRoute("/app/keuangan/akun/baru")({
  beforeLoad: ({ context }) => {
    if (!hasPermission(context.active.role, "finance_master:create")) {
      throw redirect({ to: "/app/keuangan/akun" });
    }
  },
  loader: async () => getFinanceAccountFormDataFn(),
  component: SelfHostAkunCreateRoute,
});

function SelfHostAkunCreateRoute() {
  const data = Route.useLoaderData();
  return (
    <AkunFormPage mode="create" editing={null} notFound={false} activeFunds={data.activeFunds} />
  );
}
