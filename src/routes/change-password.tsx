import { useForm } from "@tanstack/react-form";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { KeyRound } from "lucide-react";
import type { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useServerAction } from "@/hooks/use-server-action";
import { completeFirstPasswordFormSchema } from "@/modules/onboarding/schemas";
import { completeFirstPasswordChangeFn, getAppBootStateFn } from "@/modules/onboarding/server";

export const Route = createFileRoute("/change-password")({
  loader: async () => {
    const boot = await getAppBootStateFn();
    if (!boot.user) {
      throw redirect({ to: "/login" });
    }
    if (!boot.user.mustChangePassword) {
      throw redirect({ to: "/app" });
    }
    return { email: boot.user.email };
  },
  component: ChangePasswordPage,
});

function ChangePasswordPage() {
  const { email } = Route.useLoaderData();
  const router = useRouter();
  const { busy, error, run } = useServerAction();

  const defaultValues: z.input<typeof completeFirstPasswordFormSchema> = {
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: completeFirstPasswordFormSchema,
    },
    onSubmit: async ({ value }) => {
      await run(
        async () => {
          const res = await completeFirstPasswordChangeFn({
            data: {
              currentPassword: value.currentPassword,
              newPassword: value.newPassword,
            },
          });
          await router.invalidate();
          if (res.mode === "saas" && res.redirectSlug) {
            await router.navigate({ to: `/app/${res.redirectSlug}` });
          } else {
            await router.navigate({ to: "/app" });
          }
        },
        { fallbackError: "Gagal mengganti password.", invalidate: false }
      );
    },
  });

  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center flex flex-col gap-2">
          <div className="mx-auto size-10 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
            <KeyRound className="size-5" />
          </div>
          <CardTitle>Wajib Ganti Password</CardTitle>
          <CardDescription>
            Demi keamanan akun <strong>{email}</strong>, ganti password sementara sebelum mengakses
            dashboard.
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
              <form.Field name="currentPassword">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="cp-current">Password Sementara Saat Ini</FieldLabel>
                      <Input
                        id="cp-current"
                        type="password"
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
              <form.Field name="newPassword">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="cp-new">Password Baru (min. 8 karakter)</FieldLabel>
                      <Input
                        id="cp-new"
                        type="password"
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
              <form.Field name="confirmPassword">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="cp-confirm">Ulangi Password Baru</FieldLabel>
                      <Input
                        id="cp-confirm"
                        type="password"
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
              {busy ? "Menyimpan..." : "Simpan Password & Masuk"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
