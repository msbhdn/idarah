import { createFileRoute } from "@tanstack/react-router";
import { PengurusPage } from "@/modules/pengurus/PengurusPage";
import { listMembersAndInvitationsFn } from "@/modules/pengurus/server";

export const Route = createFileRoute("/app/$slug/pengaturan/pengurus")({
  loader: async ({ params }) => {
    return listMembersAndInvitationsFn({ data: { slug: params.slug } });
  },
  component: SaasPengurusRoute,
});

function SaasPengurusRoute() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  return (
    <PengurusPage
      slug={slug}
      mode={data.mode}
      mosque={data.mosque}
      canManage={data.canManage}
      currentUserId={data.currentUserId}
      departments={data.departments}
      members={data.members}
      invitations={data.invitations}
      pendingDirectAccounts={data.pendingDirectAccounts}
    />
  );
}
