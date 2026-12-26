import { useForm } from "@tanstack/react-form";
import { useRouter } from "@tanstack/react-router";
import { useRef } from "react";
import type { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useServerAction } from "@/hooks/use-server-action";
import { createRegisterSaasFormSchema, type registerSaasFormSchema } from "./schemas";
import { registerSaasMosqueFn } from "./server";

function toSlugDraft(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

interface SaasRegisterFormProps {
  userEmail: string | null;
}

export function SaasRegisterForm({ userEmail }: SaasRegisterFormProps) {
  const router = useRouter();
  const { busy, error, run } = useServerAction();
  const slugEditedRef = useRef(false);

  const defaultValues: z.input<typeof registerSaasFormSchema> = {
    mosqueName: "",
    slug: "",
    mosqueAddress: "",
    adminName: "",
    adminEmail: "",
    adminPassword: "",
    acceptTerms: false,
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: createRegisterSaasFormSchema(Boolean(userEmail)),
    },
    onSubmit: async ({ value }) => {
      await run(
        async () => {
          const res = await registerSaasMosqueFn({
            data: {
              mosqueName: value.mosqueName,
              slug: value.slug,
              mosqueAddress: value.mosqueAddress || undefined,
              acceptTerms: value.acceptTerms,
              ...(userEmail
                ? {}
                : {
                    adminName: value.adminName,
                    adminEmail: value.adminEmail,
                    adminPassword: value.adminPassword,
                  }),
            },
          });
          await router.navigate({ to: `/app/${res.mosqueSlug}` });
        },
        { fallbackError: "Gagal mendaftarkan masjid.", invalidate: false }
      );
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Daftarkan Masjid Baru</CardTitle>
        <CardDescription>
          {userEmail
            ? `Masjid baru akan ditambahkan ke akun ${userEmail} sebagai Admin/Ketua.`
            : "Buat ruang kerja masjid baru sekaligus akun Admin/Ketua pertama."}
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
                    <FieldLabel htmlFor="m-name">Nama Masjid</FieldLabel>
                    <Input
                      id="m-name"
                      placeholder="Masjid Al-Ikhlas"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => {
                        const val = e.target.value;
                        field.handleChange(val);
                        if (!slugEditedRef.current) {
                          form.setFieldValue("slug", toSlugDraft(val));
                        }
                      }}
                      aria-invalid={isInvalid}
                    />
                    {isInvalid && <FieldError errors={field.state.meta.errors} />}
                  </Field>
                );
              }}
            </form.Field>

            <form.Field name="slug">
              {(field) => {
                const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor="m-slug">Slug URL Publik</FieldLabel>
                    <Input
                      id="m-slug"
                      placeholder="masjid-al-ikhlas"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => {
                        slugEditedRef.current = true;
                        field.handleChange(e.target.value.toLowerCase());
                      }}
                      aria-invalid={isInvalid}
                    />
                    <form.Subscribe selector={(s) => s.values.slug}>
                      {(slug) => (
                        <FieldDescription className="text-xs">
                          Halaman publik akan tersedia di <code>/{slug || "nama-masjid"}</code>
                        </FieldDescription>
                      )}
                    </form.Subscribe>
                    {isInvalid && <FieldError errors={field.state.meta.errors} />}
                  </Field>
                );
              }}
            </form.Field>

            <form.Field name="mosqueAddress">
              {(field) => {
                const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor="m-addr">Alamat (Opsional)</FieldLabel>
                    <Input
                      id="m-addr"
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

            {!userEmail && (
              <>
                <Separator />
                <form.Field name="adminName">
                  {(field) => {
                    const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                    return (
                      <Field data-invalid={isInvalid}>
                        <FieldLabel htmlFor="a-name">Nama Admin / Ketua</FieldLabel>
                        <Input
                          id="a-name"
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
                        <FieldLabel htmlFor="a-email">Email Login</FieldLabel>
                        <Input
                          id="a-email"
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
                        <FieldLabel htmlFor="a-pw">Password (min. 8 karakter)</FieldLabel>
                        <Input
                          id="a-pw"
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
              </>
            )}

            <form.Field name="acceptTerms">
              {(field) => {
                const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field data-invalid={isInvalid} className="gap-1.5">
                    <div className="flex items-start gap-2.5">
                      <Checkbox
                        id="m-accept-terms"
                        checked={field.state.value}
                        onCheckedChange={(v) => field.handleChange(Boolean(v))}
                        aria-invalid={isInvalid}
                        className="mt-0.5"
                      />
                      <FieldLabel
                        htmlFor="m-accept-terms"
                        className="text-sm font-normal leading-snug"
                      >
                        Saya menyetujui Syarat &amp; Ketentuan serta Kebijakan Privasi Idarah.
                      </FieldLabel>
                    </div>
                    {isInvalid && <FieldError errors={field.state.meta.errors} />}
                  </Field>
                );
              }}
            </form.Field>
          </FieldGroup>

          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Mendaftarkan..." : "Daftar Masjid Sekarang"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
