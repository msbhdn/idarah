import { createFileRoute } from "@tanstack/react-router";
import { DashboardHome } from "@/components/layout/DashboardHome";

export const Route = createFileRoute("/app/$slug/")({
  component: SaasDashboardHomeRoute,
});

function SaasDashboardHomeRoute() {
  const { active } = Route.useRouteContext();
  return (
    <DashboardHome
      mode="saas"
      mosque={{
        id: active.mosqueId,
        name: active.mosqueName,
        slug: active.mosqueSlug,
      }}
      role={active.role}
    />
  );
}
