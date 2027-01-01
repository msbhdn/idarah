import { createFileRoute, redirect } from "@tanstack/react-router";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { PengaturanNav } from "@/modules/pengaturan/PengaturanNav";
import { PublikasiPage } from "@/modules/pengaturan/publikasi/PublikasiPage";
import { getMosqueSettingsFn } from "@/modules/pengaturan/server";

export const Route = createFileRoute("/app/pengaturan/publikasi")({
  loader: async ({ context }) => {
    const { boot } = context;
    if (boot.mode !== "self-host") {
      throw redirect({ to: "/app" });
    }
    const active = boot.memberships[0];
    if (!active) {
      throw redirect({ to: "/app" });
    }
    const data = await getMosqueSettingsFn();
    return { boot, active, data };
  },
  component: SelfHostPublikasiRoute,
});

function SelfHostPublikasiRoute() {
  const { boot, active, data } = Route.useLoaderData();
  return (
    <DashboardShell
      mode="self-host"
      mosque={{ ...data.mosque, logoUrl: active.mosqueLogoUrl }}
      role={active.role}
      userName={boot.user!.name}
      userEmail={boot.user!.email}
      userImage={boot.user!.image}
      defaultSidebarOpen={boot.sidebarOpen}
    >
      <PengaturanNav>
        <PublikasiPage
          mosqueSlug={data.mosque.slug}
          publicSettings={data.publicSettings}
          canEdit={data.canEdit}
        />
      </PengaturanNav>
    </DashboardShell>
  );
}
