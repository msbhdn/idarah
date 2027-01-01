import { createFileRoute } from "@tanstack/react-router";
import { getUserProfileFn } from "@/modules/profil/server";
import { UserProfilePage } from "@/modules/profil/UserProfilePage";

export const Route = createFileRoute("/app/$slug/profil")({
  head: () => ({
    meta: [{ title: "Profil Saya - Idarah" }],
  }),
  loader: async () => {
    return getUserProfileFn();
  },
  component: SaasUserProfileRoute,
});

function SaasUserProfileRoute() {
  const profile = Route.useLoaderData();
  return <UserProfilePage profile={profile} />;
}
