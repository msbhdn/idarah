import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { buildSeoHead } from "@/lib/seo";
import { getAppBootStateFn } from "@/modules/onboarding/server";

/** Penjaga sesi dan status wajib ganti password - DashboardShell dirender di child route. */
export const Route = createFileRoute("/app")({
  head: () => buildSeoHead({ title: "Dashboard - Idarah", robots: "noindex, nofollow", og: false }),
  beforeLoad: async () => {
    const boot = await getAppBootStateFn();
    if (boot.mode === "self-host" && !boot.initialized) {
      throw redirect({ to: "/setup" });
    }
    if (!boot.user) {
      throw redirect({ to: "/login" });
    }
    if (boot.user.mustChangePassword) {
      throw redirect({ to: "/change-password" });
    }
    return { boot };
  },
  component: () => <Outlet />,
});
