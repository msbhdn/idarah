import { useForm } from "@tanstack/react-form";
import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import type { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useServerAction } from "@/hooks/use-server-action";
import { authClient } from "@/lib/auth/client";
import { loginFormSchema } from "@/modules/onboarding/schemas";
import { getAppBootStateFn } from "@/modules/onboarding/server";

export const Route = createFileRoute("/login")({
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
            throw new Error(res.error.message || "Email atau password salah.");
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
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center flex flex-col gap-2">
          <div className="mx-auto size-10 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
            <Building2 className="size-5" />
          </div>
          <CardTitle>Login Pengurus Idarah</CardTitle>
          <CardDescription>
            Masuk dengan email dan password yang terdaftar oleh DKM.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void form.handleSubmit();
            }}
          >
            {error && <Alert variant="destructive">{error}</Alert>}
            <FieldGroup className="gap-4">
              <form.Field name="email">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="l-email">Email</FieldLabel>
                      <Input
                        id="l-email"
                        type="email"
                        autoComplete="email"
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
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="l-password">Password</FieldLabel>
                      <Input
                        id="l-password"
                        type="password"
                        autoComplete="current-password"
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
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Memeriksa..." : "Masuk"}
            </Button>
          </form>
          <div className="mt-4 text-center text-xs text-muted-foreground">
            <Link to="/" className="underline hover:text-foreground">
              {mode === "saas"
                ? "Kembali ke halaman pendaftaran masjid"
                : "Kembali ke halaman publik masjid"}
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
