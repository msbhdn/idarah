import { useForm } from "@tanstack/react-form";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import type { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useServerAction } from "@/hooks/use-server-action";
import { setupSelfHostFormSchema } from "@/modules/onboarding/schemas";
import { getAppBootStateFn, setupSelfHostMosqueFn } from "@/modules/onboarding/server";

export const Route = createFileRoute("/setup")({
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
  const { busy, error, run } = useServerAction();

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
      await run(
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
          await router.navigate({ to: "/app" });
        },
        { fallbackError: "Gagal melakukan setup awal.", invalidate: false }
      );
    },
  });

  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center flex flex-col gap-2">
          <div className="mx-auto size-10 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
            <Building2 className="size-5" />
          </div>
          <CardTitle>Setup Awal Idarah (Self-Host)</CardTitle>
          <CardDescription>
            Buat profil masjid default dan akun Admin/Ketua pertama. Setelah selesai, halaman ini
            akan dinonaktifkan secara otomatis.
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
              <form.Field name="mosqueName">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="s-name">Nama Masjid</FieldLabel>
                      <Input
                        id="s-name"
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
              <div className="grid gap-3 sm:grid-cols-2">
                <form.Field name="mosqueAddress">
                  {(field) => {
                    const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                    return (
                      <Field data-invalid={isInvalid}>
                        <FieldLabel htmlFor="s-addr">Alamat (Opsional)</FieldLabel>
                        <Input
                          id="s-addr"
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
                      <Field data-invalid={isInvalid}>
                        <FieldLabel htmlFor="s-phone">Telepon (Opsional)</FieldLabel>
                        <Input
                          id="s-phone"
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
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="s-aname">Nama Admin / Ketua</FieldLabel>
                      <Input
                        id="s-aname"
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
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="s-aemail">Email Admin</FieldLabel>
                      <Input
                        id="s-aemail"
                        type="email"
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
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="s-apw">Password (min. 8 karakter)</FieldLabel>
                      <Input
                        id="s-apw"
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
              {busy ? "Menyimpan..." : "Mulai Menggunakan Idarah"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
