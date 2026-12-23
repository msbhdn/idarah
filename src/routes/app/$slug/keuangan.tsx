import { createFileRoute, Outlet } from "@tanstack/react-router";
import { KeuanganNav } from "@/modules/keuangan/KeuanganNav";

export const Route = createFileRoute("/app/$slug/keuangan")({
  component: SaasKeuanganLayout,
});

function SaasKeuanganLayout() {
  const { slug } = Route.useParams();
  const { active } = Route.useRouteContext();
  return (
    <KeuanganNav slug={slug} role={active.role}>
      <Outlet />
    </KeuanganNav>
  );
}
