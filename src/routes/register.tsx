import { createFileRoute, redirect } from "@tanstack/react-router";
import { canUserCreateAdditionalMosque, MAX_ACTIVE_MOSQUES_PER_USER } from "@/lib/mosque-quota";
import { buildSeoHead, getSiteUrlFromMatches } from "@/lib/seo";
import { SaasRegisterForm } from "@/modules/onboarding/SaasRegisterForm";
import { getAppBootStateFn, getPublicAuthConfigFn } from "@/modules/onboarding/server";

export const Route = createFileRoute("/register")({
  head: ({ matches }) =>
    buildSeoHead({
      title: "Daftar Masjid - Idarah",
      description:
        "Daftarkan ruang kerja DKM masjid Anda secara gratis di Idarah dan mulai kelola keuangan ISAK 35 serta transparansi jamaah.",
      siteUrl: getSiteUrlFromMatches(matches),
      path: "/register",
      robots: "noindex, follow",
    }),
  loader: async () => {
    const [boot, authConfig] = await Promise.all([getAppBootStateFn(), getPublicAuthConfigFn()]);
    if (boot.mode !== "saas") {
      throw redirect({ to: "/" });
    }
    if (boot.user?.mustChangePassword) {
      throw redirect({ to: "/change-password" });
    }
    return {
      userEmail: boot.user?.email ?? null,
      userEmailVerified: boot.user ? boot.user.emailVerified : true,
      activeMosqueCount: boot.memberships.length,
      maxMosques: MAX_ACTIVE_MOSQUES_PER_USER,
      canAddMosque: boot.user ? canUserCreateAdditionalMosque(boot.memberships) : true,
      turnstileSiteKey: boot.user ? null : authConfig.turnstileSiteKey,
    };
  },
  component: RegisterPage,
});

function RegisterPage() {
  const data = Route.useLoaderData();
  return (
    <SaasRegisterForm
      userEmail={data.userEmail}
      userEmailVerified={data.userEmailVerified}
      activeMosqueCount={data.activeMosqueCount}
      maxMosques={data.maxMosques}
      canAddMosque={data.canAddMosque}
      turnstileSiteKey={data.turnstileSiteKey}
    />
  );
}
