import { useForm } from "@tanstack/react-form";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import type { z } from "zod";
import { AuthEditorialShell } from "@/components/layout/PublicChrome";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/components/ui/toast";
import { useServerAction } from "@/hooks/use-server-action";
import { buildSeoHead } from "@/lib/seo";
import { setupSelfHostFormSchema } from "@/modules/onboarding/schemas";
import { getAppBootStateFn, setupSelfHostMosqueFn } from "@/modules/onboarding/server";

export const Route = createFileRoute("/setup")({
  head: () =>
    buildSeoHead({ title: "Setup Awal - Idarah", robots: "noindex, nofollow", og: false }),
  loader: async () => {
    const boot = await getAppBootStateFn();
    if (boot.mode !== "self-host" || boot.initialized) {
      throw redirect({ to: "/" });
    }
    return boot;
  },
  component: SetupPage,
});

function SetupPage() {
  const router = useRouter();
  const { busy, run } = useServerAction();

  const defaultValues: z.input<typeof setupSelfHostFormSchema> = {
    mosqueName: "",
    mosqueAddress: "",
    mosquePhone: "",
    adminName: "",
    adminEmail: "",
    adminPassword: "",
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: setupSelfHostFormSchema,
    },
    onSubmit: async ({ value }) => {
      const outcome = await run(
        async () => {
          await setupSelfHostMosqueFn({
            data: {
              mosqueName: value.mosqueName,
              mosqueAddress: value.mosqueAddress || undefined,
              mosquePhone: value.mosquePhone || undefined,
              adminName: value.adminName,
              adminEmail: value.adminEmail,
              adminPassword: value.adminPassword,
            },
          });
        },
        { fallbackError: "Gagal melakukan setup awal.", invalidate: false }
      );
      if (!outcome.ok) {
        toast.add({
          type: "error",
          title: "Gagal melakukan setup awal",
          description: outcome.error,
        });
        return;
      }
      toast.add({
        type: "success",
        title: "Setup awal selesai",
        description: "Profil masjid dan akun Admin/Ketua berhasil dibuat.",
      });
      await router.navigate({ to: "/app" });
    },
  });

  return (
    <AuthEditorialShell maxWidth="lg">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex size-11 items-center justify-center rounded-2xl border border-secondary/50 bg-secondary/25 text-foreground">
          <Building2 className="size-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">
            Setup Awal Idarah
          </h1>
          <p className="text-sm text-muted-foreground">
            Buat profil masjid default dan akun Admin/Ketua pertama. Setelah selesai, halaman ini
            akan dinonaktifkan secara otomatis.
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
          <form.Field name="mosqueName">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field className="gap-2" data-invalid={isInvalid}>
                  <FieldLabel htmlFor="s-name">Nama Masjid</FieldLabel>
                  <Input
                    id="s-name"
                    placeholder="Masjid Al-Ikhlas"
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
          <div className="grid gap-4 sm:grid-cols-2">
            <form.Field name="mosqueAddress">
              {(field) => {
                const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field className="gap-2" data-invalid={isInvalid}>
                    <FieldLabel htmlFor="s-addr">Alamat (Opsional)</FieldLabel>
                    <Input
                      id="s-addr"
                      placeholder="Jl. Merdeka No. 10, Bandung"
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
            <form.Field name="mosquePhone">
              {(field) => {
                const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field className="gap-2" data-invalid={isInvalid}>
                    <FieldLabel htmlFor="s-phone">Telepon (Opsional)</FieldLabel>
                    <Input
                      id="s-phone"
                      placeholder="0812-3456-7890"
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
          </div>
          <Separator />
          <form.Field name="adminName">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field className="gap-2" data-invalid={isInvalid}>
                  <FieldLabel htmlFor="s-aname">Nama Admin / Ketua</FieldLabel>
                  <Input
                    id="s-aname"
                    placeholder="Contoh: H. Ahmad Fauzi"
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
          <form.Field name="adminEmail">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field className="gap-2" data-invalid={isInvalid}>
                  <FieldLabel htmlFor="s-aemail">Email Admin</FieldLabel>
                  <Input
                    id="s-aemail"
                    type="email"
                    placeholder="ketua@masjid.or.id"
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
          <form.Field name="adminPassword">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field className="gap-2" data-invalid={isInvalid}>
                  <FieldLabel htmlFor="s-apw">Kata Sandi (min. 8 karakter)</FieldLabel>
                  <Input
                    id="s-apw"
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
        </FieldGroup>
        <Button type="submit" className="h-11 w-full" disabled={busy}>
          {busy ? "Menyimpan..." : "Mulai Menggunakan Idarah"}
        </Button>
      </form>
    </AuthEditorialShell>
  );
}
