import { createFileRoute, notFound } from "@tanstack/react-router";
import { NotFoundCard } from "@/components/layout/NotFound";
import { PublicMosquePage } from "@/modules/publik/PublicMosquePage";
import { getPublicMosquePageDataFn } from "@/modules/publik/server";

export const Route = createFileRoute("/$slug")({
  loader: async ({ params }) => {
    const pubData = await getPublicMosquePageDataFn({ data: { slug: params.slug } });
    if (!pubData || pubData.mode !== "saas") {
      throw notFound();
    }
    return { pubData };
  },
  notFoundComponent: MosqueNotFoundPage,
  component: PublicMosqueSlugPage,
});

function MosqueNotFoundPage() {
  return (
    <NotFoundCard
      title="Masjid Tidak Ditemukan"
      description="Halaman publik masjid yang Anda cari tidak terdaftar atau sedang tidak aktif."
    />
  );
}

function PublicMosqueSlugPage() {
  const { pubData } = Route.useLoaderData();
  return <PublicMosquePage data={pubData} />;
}
