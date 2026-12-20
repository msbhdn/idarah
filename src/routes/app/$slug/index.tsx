import { createFileRoute } from "@tanstack/react-router";
import { DashboardHome } from "@/components/layout/DashboardHome";
import { getDashboardOverviewFn } from "@/modules/kelembagaan/server";

export const Route = createFileRoute("/app/$slug/")({
  loader: async ({ params }) => getDashboardOverviewFn({ data: { slug: params.slug } }),
  component: SaasDashboardHomeRoute,
});

function SaasDashboardHomeRoute() {
  const { active } = Route.useRouteContext();
  const overview = Route.useLoaderData();
  return (
    <DashboardHome
      mode="saas"
      mosque={{
        id: active.mosqueId,
        name: active.mosqueName,
        slug: active.mosqueSlug,
      }}
      role={active.role}
      overview={overview}
    />
  );
}
