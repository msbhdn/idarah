import { createFileRoute, redirect } from "@tanstack/react-router";
import { SaasRegisterForm } from "@/modules/onboarding/SaasRegisterForm";
import { getAppBootStateFn } from "@/modules/onboarding/server";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [{ title: "Daftar Masjid - Idarah" }],
  }),
  loader: async () => {
    const boot = await getAppBootStateFn();
    if (boot.mode !== "saas") {
      throw redirect({ to: "/" });
    }
    if (boot.user?.mustChangePassword) {
      throw redirect({ to: "/change-password" });
    }
    return { userEmail: boot.user?.email ?? null };
  },
  component: RegisterPage,
});

function RegisterPage() {
  const { userEmail } = Route.useLoaderData();
  return <SaasRegisterForm userEmail={userEmail} />;
}
