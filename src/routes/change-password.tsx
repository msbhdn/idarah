import { useForm } from "@tanstack/react-form";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { KeyRound } from "lucide-react";
import type { z } from "zod";
import { AuthEditorialShell } from "@/components/layout/PublicChrome";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { useServerAction } from "@/hooks/use-server-action";
import { buildSeoHead } from "@/lib/seo";
import { completeFirstPasswordFormSchema } from "@/modules/onboarding/schemas";
import { completeFirstPasswordChangeFn, getAppBootStateFn } from "@/modules/onboarding/server";

export const Route = createFileRoute("/change-password")({
  head: () =>
    buildSeoHead({ title: "Ganti Kata Sandi - Idarah", robots: "noindex, nofollow", og: false }),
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
  const { busy, run } = useServerAction();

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
      const outcome = await run(
        async () => {
          return completeFirstPasswordChangeFn({
            data: {
              currentPassword: value.currentPassword,
              newPassword: value.newPassword,
            },
          });
        },
        { fallbackError: "Gagal mengganti kata sandi.", invalidate: false }
      );
      if (!outcome.ok) {
        toast.add({
          type: "error",
          title: "Gagal mengganti kata sandi",
          description: outcome.error,
        });
        return;
      }
      toast.add({
        type: "success",
        title: "Kata sandi berhasil diperbarui",
        description: "Kata sandi baru telah disimpan.",
      });
      await router.invalidate();
      if (outcome.data.mode === "saas" && outcome.data.redirectSlug) {
        await router.navigate({ to: `/app/${outcome.data.redirectSlug}` });
      } else {
        await router.navigate({ to: "/app" });
      }
    },
  });

  return (
    <AuthEditorialShell maxWidth="md">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex size-11 items-center justify-center rounded-2xl border border-secondary/50 bg-secondary/25 text-foreground">
          <KeyRound className="size-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">
            Wajib Ganti Kata Sandi
          </h1>
          <p className="text-sm text-muted-foreground">
            Demi keamanan akun <strong>{email}</strong>, ganti kata sandi sementara sebelum
            mengakses dashboard.
          </p>
        </div>
      </div>

      <form
        noValidate
        className="mt-8 flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
      >
        <FieldGroup className="gap-5">
          <form.Field name="currentPassword">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field className="gap-2" data-invalid={isInvalid}>
                  <FieldLabel htmlFor="cp-current">Kata Sandi Sementara Saat Ini</FieldLabel>
                  <Input
                    id="cp-current"
                    type="password"
                    placeholder="Masukkan kata sandi sementara dari Admin"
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
                <Field className="gap-2" data-invalid={isInvalid}>
                  <FieldLabel htmlFor="cp-new">Kata Sandi Baru (min. 8 karakter)</FieldLabel>
                  <Input
                    id="cp-new"
                    type="password"
                    placeholder="Minimal 8 karakter"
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
                <Field className="gap-2" data-invalid={isInvalid}>
                  <FieldLabel htmlFor="cp-confirm">Ulangi Kata Sandi Baru</FieldLabel>
                  <Input
                    id="cp-confirm"
                    type="password"
                    placeholder="Ketik ulang kata sandi baru"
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
        <Button type="submit" className="h-11 w-full" disabled={busy}>
          {busy ? "Menyimpan..." : "Simpan Kata Sandi & Masuk"}
        </Button>
      </form>
    </AuthEditorialShell>
  );
}
