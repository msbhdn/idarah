import { createFileRoute, redirect } from "@tanstack/react-router";
import { NotFoundCard } from "@/components/layout/NotFound";
import { getSiteUrlFromMatches } from "@/lib/seo";
import { getAppBootStateFn } from "@/modules/onboarding/server";
import { SaasLandingPage } from "@/modules/publik/landing/SaasLandingPage";
import { PublicMosquePage } from "@/modules/publik/PublicMosquePage";
import { buildLandingHead, buildMosqueHead, buildNotFoundMosqueHead } from "@/modules/publik/seo";
import { getPublicMosquePageDataFn } from "@/modules/publik/server";

export const Route = createFileRoute("/")({
  head: ({ loaderData, matches }) => {
    const siteUrl = getSiteUrlFromMatches(matches);
    if (loaderData?.boot.mode === "self-host") {
      if (!loaderData.pubData) {
        return buildNotFoundMosqueHead();
      }
      return buildMosqueHead(siteUrl, "/", loaderData.pubData.mosque);
    }
    return buildLandingHead(siteUrl);
  },
  loader: async () => {
    const boot = await getAppBootStateFn();
    if (boot.mode === "self-host") {
      if (!boot.initialized) {
        throw redirect({ to: "/setup" });
      }
      const pubData = await getPublicMosquePageDataFn();
      return { boot, pubData };
    }
    return { boot, pubData: null };
  },
  component: IndexPage,
});

function IndexPage() {
  const { boot, pubData } = Route.useLoaderData();

  if (boot.mode === "self-host") {
    if (!pubData) {
      return (
        <NotFoundCard
          title="Masjid Tidak Ditemukan"
          description="Halaman publik masjid belum tersedia atau sedang tidak aktif."
        />
      );
    }
    return <PublicMosquePage data={pubData} isLoggedIn={Boolean(boot.user)} />;
  }

  return <SaasLandingPage user={boot.user} />;
}
