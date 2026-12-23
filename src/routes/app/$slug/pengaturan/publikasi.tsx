import { createFileRoute } from "@tanstack/react-router";
import { PengaturanNav } from "@/modules/pengaturan/PengaturanNav";
import { PublikasiPage } from "@/modules/pengaturan/publikasi/PublikasiPage";
import { getMosqueSettingsFn } from "@/modules/pengaturan/server";

export const Route = createFileRoute("/app/$slug/pengaturan/publikasi")({
  loader: async ({ params }) => {
    return getMosqueSettingsFn({ data: { slug: params.slug } });
  },
  component: SaasPublikasiRoute,
});

function SaasPublikasiRoute() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  return (
    <PengaturanNav slug={slug}>
      <PublikasiPage
        slug={slug}
        mosqueSlug={data.mosque.slug}
        publicSettings={data.publicSettings}
        canEdit={data.canEdit}
      />
    </PengaturanNav>
  );
}
