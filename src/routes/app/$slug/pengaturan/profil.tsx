import { createFileRoute } from "@tanstack/react-router";
import { PengaturanNav } from "@/modules/pengaturan/PengaturanNav";
import { ProfilMasjidPage } from "@/modules/pengaturan/profil/ProfilMasjidPage";
import { getMosqueSettingsFn } from "@/modules/pengaturan/server";

export const Route = createFileRoute("/app/$slug/pengaturan/profil")({
  loader: async ({ params }) => {
    return getMosqueSettingsFn({ data: { slug: params.slug } });
  },
  component: SaasProfilMasjidRoute,
});

function SaasProfilMasjidRoute() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  return (
    <PengaturanNav slug={slug}>
      <ProfilMasjidPage slug={slug} mosque={data.mosque} canEdit={data.canEdit} />
    </PengaturanNav>
  );
}
