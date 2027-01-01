import { createFileRoute, redirect } from "@tanstack/react-router";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { getUserProfileFn } from "@/modules/profil/server";
import { UserProfilePage } from "@/modules/profil/UserProfilePage";

export const Route = createFileRoute("/app/profil")({
  head: () => ({
    meta: [{ title: "Profil Saya - Idarah" }],
  }),
  loader: async ({ context }) => {
    const { boot } = context;
    if (boot.mode !== "self-host") {
      throw redirect({ to: "/app" });
    }
    const active = boot.memberships[0];
    if (!active) {
      throw redirect({ to: "/app" });
    }
    const profile = await getUserProfileFn();
    return { boot, active, profile };
  },
  component: SelfHostUserProfileRoute,
});

function SelfHostUserProfileRoute() {
  const { boot, active, profile } = Route.useLoaderData();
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
      <UserProfilePage profile={profile} />
    </DashboardShell>
  );
}
