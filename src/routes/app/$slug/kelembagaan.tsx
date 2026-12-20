import { createFileRoute, Outlet } from "@tanstack/react-router";
import { KelembagaanNav } from "@/modules/kelembagaan/KelembagaanNav";

export const Route = createFileRoute("/app/$slug/kelembagaan")({
  component: SaasKelembagaanLayout,
});

function SaasKelembagaanLayout() {
  const { slug } = Route.useParams();
  return (
    <KelembagaanNav slug={slug}>
      <Outlet />
    </KelembagaanNav>
  );
}
