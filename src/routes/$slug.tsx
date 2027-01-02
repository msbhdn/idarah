import { createFileRoute, notFound } from "@tanstack/react-router";
import { NotFoundCard } from "@/components/layout/NotFound";
import { getSiteUrlFromMatches } from "@/lib/seo";
import { PublicMosquePage } from "@/modules/publik/PublicMosquePage";
import { buildMosqueHead, buildNotFoundMosqueHead } from "@/modules/publik/seo";
import { getPublicMosquePageDataFn } from "@/modules/publik/server";

export const Route = createFileRoute("/$slug")({
  loader: async ({ params }) => {
    const pubData = await getPublicMosquePageDataFn({ data: { slug: params.slug } });
    if (!pubData || pubData.mode !== "saas") {
      throw notFound();
    }
    return { pubData };
  },
  head: ({ loaderData, matches }) => {
    if (!loaderData?.pubData) {
      return buildNotFoundMosqueHead();
    }
    const siteUrl = getSiteUrlFromMatches(matches);
    return buildMosqueHead(
      siteUrl,
      `/${loaderData.pubData.mosque.slug}`,
      loaderData.pubData.mosque
    );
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
