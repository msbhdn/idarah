import { createFileRoute, redirect } from "@tanstack/react-router";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { PengaturanNav } from "@/modules/pengaturan/PengaturanNav";
import { ProfilMasjidPage } from "@/modules/pengaturan/profil/ProfilMasjidPage";
import { getMosqueSettingsFn } from "@/modules/pengaturan/server";

export const Route = createFileRoute("/app/pengaturan/profil")({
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
  component: SelfHostProfilMasjidRoute,
});

function SelfHostProfilMasjidRoute() {
  const { boot, active, data } = Route.useLoaderData();
  return (
    <DashboardShell
      mode="self-host"
      mosque={{ ...data.mosque, logoUrl: data.mosque.logoUrl ?? active.mosqueLogoUrl }}
      role={active.role}
      userName={boot.user!.name}
      userEmail={boot.user!.email}
      userImage={boot.user!.image}
      defaultSidebarOpen={boot.sidebarOpen}
    >
      <PengaturanNav>
        <ProfilMasjidPage mosque={data.mosque} canEdit={data.canEdit} />
      </PengaturanNav>
    </DashboardShell>
  );
}
