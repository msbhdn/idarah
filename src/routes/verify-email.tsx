import { createFileRoute, redirect } from "@tanstack/react-router";
import { buildSeoHead } from "@/lib/seo";
import { VerifyEmailView } from "@/modules/onboarding/VerifyEmailView";
import { getAppBootStateFn, getEmailVerificationPreviewFn } from "@/modules/onboarding/server";

export const Route = createFileRoute("/verify-email")({
  head: () =>
    buildSeoHead({ title: "Verifikasi Email - Idarah", robots: "noindex, nofollow", og: false }),
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search.token === "string" ? search.token : "",
  }),
  loaderDeps: ({ search }) => ({ token: search.token }),
  loader: async ({ deps }) => {
    const boot = await getAppBootStateFn();
    if (boot.mode !== "saas") {
      throw redirect({ to: "/" });
    }
    if (!deps.token) {
      return { token: "", preview: { status: "INVALID" as const } };
    }
    const preview = await getEmailVerificationPreviewFn({ data: { token: deps.token } });
    return { token: deps.token, preview };
  },
  component: VerifyEmailPage,
});

function VerifyEmailPage() {
  const { token, preview } = Route.useLoaderData();
  return <VerifyEmailView token={token} preview={preview} />;
}
