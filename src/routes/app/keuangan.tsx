import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { KeuanganNav } from "@/modules/keuangan/KeuanganNav";

export const Route = createFileRoute("/app/keuangan")({
  beforeLoad: ({ context }) => {
    const { boot } = context;
    if (boot.mode !== "self-host") {
      throw redirect({ to: "/app" });
    }
    const active = boot.memberships[0];
    if (!active) {
      throw redirect({ to: "/app" });
    }
    return { boot, active };
  },
  component: SelfHostKeuanganLayout,
});

function SelfHostKeuanganLayout() {
  const { boot, active } = Route.useRouteContext();
  return (
    <DashboardShell
      mode="self-host"
      mosque={{
        id: active.mosqueId,
        name: active.mosqueName,
        slug: active.mosqueSlug,
        logoUrl: active.mosqueLogoUrl,
      }}
      role={active.role}
      userName={boot.user!.name}
      userEmail={boot.user!.email}
      userImage={boot.user!.image}
      defaultSidebarOpen={boot.sidebarOpen}
    >
      <KeuanganNav role={active.role}>
        <Outlet />
      </KeuanganNav>
    </DashboardShell>
  );
}
