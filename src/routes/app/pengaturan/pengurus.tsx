import { createFileRoute, redirect } from "@tanstack/react-router";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { PengurusPage } from "@/modules/pengurus/PengurusPage";
import { listMembersAndInvitationsFn } from "@/modules/pengurus/server";

export const Route = createFileRoute("/app/pengaturan/pengurus")({
  loader: async ({ context }) => {
    const { boot } = context;
    if (boot.mode !== "self-host") {
      throw redirect({ to: "/app" });
    }
    const active = boot.memberships[0];
    if (!active) {
      throw redirect({ to: "/app" });
    }
    const data = await listMembersAndInvitationsFn();
    return { boot, active, data };
  },
  component: SelfHostPengurusRoute,
});

function SelfHostPengurusRoute() {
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
      <PengurusPage
        mode={data.mode}
        mosque={data.mosque}
        canManage={data.canManage}
        currentUserId={data.currentUserId}
        departments={data.departments}
        members={data.members}
        invitations={data.invitations}
        pendingDirectAccounts={data.pendingDirectAccounts}
      />
    </DashboardShell>
  );
}
