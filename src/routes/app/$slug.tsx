import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { DashboardShell } from "@/components/layout/DashboardShell";

export const Route = createFileRoute("/app/$slug")({
  beforeLoad: ({ context, params }) => {
    const { boot } = context;
    if (boot.mode !== "saas") {
      throw redirect({ to: "/app" });
    }
    const active = boot.memberships.find((m) => m.mosqueSlug === params.slug.toLowerCase());
    if (!active) {
      throw new Error("Akses ditolak: Anda bukan pengurus aktif masjid ini.");
    }
    return { boot, active };
  },
  component: SaasTenantLayout,
});

function SaasTenantLayout() {
  const { boot, active } = Route.useRouteContext();
  return (
    <DashboardShell
      mode="saas"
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
      memberships={boot.memberships}
      defaultSidebarOpen={boot.sidebarOpen}
    >
      <Outlet />
    </DashboardShell>
  );
}
