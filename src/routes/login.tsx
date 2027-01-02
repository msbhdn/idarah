import { useForm } from "@tanstack/react-form";
import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import type { z } from "zod";
import { AuthSplitLayout } from "@/components/layout/PublicChrome";
import { TurnstileWidget } from "@/components/turnstile-widget";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { useServerAction } from "@/hooks/use-server-action";
import { authClient } from "@/lib/auth/client";
import { translateBetterAuthError } from "@/lib/auth/errors";
import { buildSeoHead, getSiteUrlFromMatches } from "@/lib/seo";
import { LoginShowcasePanel } from "@/modules/onboarding/AuthShowcasePanels";
import { loginFormSchema } from "@/modules/onboarding/schemas";
import { getAppBootStateFn, getPublicAuthConfigFn } from "@/modules/onboarding/server";

export const Route = createFileRoute("/login")({
  head: ({ matches }) =>
    buildSeoHead({
      title: "Masuk Pengurus - Idarah",
      description:
        "Masuk ke dashboard pengurus DKM Idarah untuk mengelola kelembagaan dan keuangan masjid secara amanah.",
      siteUrl: getSiteUrlFromMatches(matches),
      path: "/login",
      robots: "noindex, follow",
    }),
  loader: async () => {
    const [boot, authConfig] = await Promise.all([getAppBootStateFn(), getPublicAuthConfigFn()]);
    if (boot.mode === "self-host" && !boot.initialized) {
      throw redirect({ to: "/setup" });
    }
    if (boot.user) {
      if (boot.user.mustChangePassword) {
        throw redirect({ to: "/change-password" });
      }
      if (boot.mode === "self-host") {
        throw redirect({ to: "/app" });
      }
      if (boot.memberships.length === 1) {
        throw redirect({
          to: "/app/$slug",
          params: { slug: boot.memberships[0]!.mosqueSlug },
        });
      }
      throw redirect({ to: "/app" });
    }
    return { mode: boot.mode, turnstileSiteKey: authConfig.turnstileSiteKey };
  },
  component: LoginPage,
});

function LoginPage() {
  const { mode, turnstileSiteKey } = Route.useLoaderData();
  const router = useRouter();
  const { busy, run } = useServerAction();
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  const defaultValues: z.input<typeof loginFormSchema> = {
    email: "",
    password: "",
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: loginFormSchema,
    },
    onSubmit: async ({ value }) => {
      const outcome = await run(
        async () => {
          const res = await authClient.signIn.email({
            email: value.email.trim().toLowerCase(),
            password: value.password,
            fetchOptions: turnstileToken
              ? { headers: { "x-captcha-response": turnstileToken } }
              : undefined,
          });
          if (res.error) {
            throw new Error(translateBetterAuthError(res.error, "Email atau kata sandi salah."));
          }
          await router.invalidate();
          const boot = await getAppBootStateFn();
          if (boot.user?.mustChangePassword) {
            await router.navigate({ to: "/change-password" });
            return;
          }
          if (boot.mode === "saas" && boot.memberships.length === 1) {
            await router.navigate({ to: `/app/${boot.memberships[0]!.mosqueSlug}` });
            return;
          }
          await router.navigate({ to: "/app" });
        },
        { fallbackError: "Gagal masuk.", invalidate: false }
      );
      if (!outcome.ok) {
        toast.add({
          type: "error",
          title: "Gagal masuk",
          description: outcome.error,
        });
        if (turnstileSiteKey) {
          setTurnstileResetKey((prev) => prev + 1);
        }
      }
    },
  });

  return (
    <AuthSplitLayout aside={<LoginShowcasePanel />} asideClassName="bg-zinc-950 bg-none p-0 xl:p-0">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Masuk Pengurus</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Masuk dengan email dan kata sandi yang terdaftar oleh DKM.
        </p>
      </div>

      <form
        noValidate
        className="mt-8 flex flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
      >
        <FieldGroup className="gap-5">
          <form.Field name="email">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field className="gap-2" data-invalid={isInvalid}>
                  <FieldLabel htmlFor="l-email">Email</FieldLabel>
                  <Input
                    id="l-email"
                    type="email"
                    autoComplete="email"
                    placeholder="nama@contoh.com"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    aria-invalid={isInvalid}
                  />
                  {isInvalid && <FieldError errors={field.state.meta.errors} />}
                </Field>
              );
            }}
          </form.Field>
          <form.Field name="password">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field className="gap-2" data-invalid={isInvalid}>
                  <FieldLabel htmlFor="l-password">Kata Sandi</FieldLabel>
                  <Input
                    id="l-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi Anda"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    aria-invalid={isInvalid}
                  />
                  {isInvalid && <FieldError errors={field.state.meta.errors} />}
                </Field>
              );
            }}
          </form.Field>
          {turnstileSiteKey && (
            <TurnstileWidget
              siteKey={turnstileSiteKey}
              resetKey={turnstileResetKey}
              onTokenChange={setTurnstileToken}
            />
          )}
        </FieldGroup>
        <Button
          type="submit"
          className="h-11 w-full"
          disabled={busy || (Boolean(turnstileSiteKey) && !turnstileToken)}
        >
          {busy ? "Memeriksa..." : "Masuk"}
        </Button>
      </form>

      <div className="mt-6 flex flex-col gap-2 text-center text-sm text-muted-foreground">
        {mode === "saas" && (
          <p>
            Belum mendaftarkan masjid?{" "}
            <Link
              to="/register"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            >
              Daftar masjid baru
            </Link>
          </p>
        )}
        <Link to="/" className="text-xs underline underline-offset-4 hover:text-foreground">
          {mode === "saas" ? "Kembali ke beranda Idarah" : "Kembali ke halaman publik masjid"}
        </Link>
      </div>
    </AuthSplitLayout>
  );
}
