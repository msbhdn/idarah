import { useForm } from "@tanstack/react-form";
import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import type { z } from "zod";
import { AuthSplitLayout } from "@/components/layout/PublicChrome";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useServerAction } from "@/hooks/use-server-action";
import { authClient } from "@/lib/auth/client";
import { LoginShowcasePanel } from "@/modules/onboarding/AuthShowcasePanels";
import { loginFormSchema } from "@/modules/onboarding/schemas";
import { getAppBootStateFn } from "@/modules/onboarding/server";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [{ title: "Masuk Pengurus - Idarah" }],
  }),
  loader: async () => {
    const boot = await getAppBootStateFn();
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
    return { mode: boot.mode };
  },
  component: LoginPage,
});

function LoginPage() {
  const { mode } = Route.useLoaderData();
  const router = useRouter();
  const { busy, error, run } = useServerAction();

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
      await run(
        async () => {
          const res = await authClient.signIn.email({
            email: value.email.trim().toLowerCase(),
            password: value.password,
          });
          if (res.error) {
            throw new Error(res.error.message || "Email atau kata sandi salah.");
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
        {error && <Alert variant="destructive">{error}</Alert>}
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
        </FieldGroup>
        <Button type="submit" className="h-11 w-full rounded-full" disabled={busy}>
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
