import { createFileRoute, redirect } from "@tanstack/react-router";
import { SaasRegisterForm } from "@/modules/onboarding/SaasRegisterForm";
import { getAppBootStateFn, getPublicAuthConfigFn } from "@/modules/onboarding/server";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [{ title: "Daftar Masjid - Idarah" }],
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
      turnstileSiteKey: boot.user ? null : authConfig.turnstileSiteKey,
    };
  },
  component: RegisterPage,
});

function RegisterPage() {
  const { userEmail, turnstileSiteKey } = Route.useLoaderData();
  return <SaasRegisterForm userEmail={userEmail} turnstileSiteKey={turnstileSiteKey} />;
}
