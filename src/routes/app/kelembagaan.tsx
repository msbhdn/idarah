import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { KelembagaanNav } from "@/modules/kelembagaan/KelembagaanNav";

export const Route = createFileRoute("/app/kelembagaan")({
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
  component: SelfHostKelembagaanLayout,
});

function SelfHostKelembagaanLayout() {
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
      <KelembagaanNav>
        <Outlet />
      </KelembagaanNav>
    </DashboardShell>
  );
}
