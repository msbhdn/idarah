import { useForm } from "@tanstack/react-form";
import { Link, useRouter } from "@tanstack/react-router";
import { useRef, useState } from "react";
import type { z } from "zod";
import { AuthSplitLayout } from "@/components/layout/PublicChrome";
import { TurnstileWidget } from "@/components/turnstile-widget";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useServerAction } from "@/hooks/use-server-action";
import { RegisterPreviewPanel } from "./AuthShowcasePanels";
import { PendingVerificationNotice } from "./PendingVerificationNotice";
import { createRegisterSaasFormSchema, type registerSaasFormSchema } from "./schemas";
import { registerSaasMosqueFn } from "./server";
import type { PendingVerificationResponse } from "./verification-service";

function toSlugDraft(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

interface SaasRegisterFormProps {
  userEmail: string | null;
  turnstileSiteKey?: string | null;
}

export function SaasRegisterForm({ userEmail, turnstileSiteKey = null }: SaasRegisterFormProps) {
  const router = useRouter();
  const { busy, error, run } = useServerAction();
  const slugEditedRef = useRef(false);
  const [pending, setPending] = useState<PendingVerificationResponse | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  const defaultValues: z.input<typeof registerSaasFormSchema> = {
    mosqueName: "",
    slug: "",
    mosqueAddress: "",
    adminName: "",
    adminEmail: "",
    adminPassword: "",
    acceptTerms: false,
    website: "",
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: createRegisterSaasFormSchema(Boolean(userEmail)),
    },
    onSubmit: async ({ value }) => {
      const outcome = await run(
        async () => {
          return registerSaasMosqueFn({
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
                    website: value.website || undefined,
                    turnstileToken: turnstileToken || undefined,
                  }),
            },
          });
        },
        { fallbackError: "Gagal mendaftarkan masjid.", invalidate: false }
      );
      if (!outcome.ok) {
        if (!userEmail && turnstileSiteKey) {
          setTurnstileResetKey((prev) => prev + 1);
        }
        return;
      }
      if (outcome.data.status === "PENDING_VERIFICATION") {
        setPending(outcome.data);
        return;
      }
      await router.navigate({ to: `/app/${outcome.data.mosqueSlug}` });
    },
  });

  if (pending) {
    return (
      <AuthSplitLayout
        aside={<RegisterPreviewPanel mosqueName={pending.mosqueName} slug="" mosqueAddress="" />}
      >
        <PendingVerificationNotice pending={pending} />
      </AuthSplitLayout>
    );
  }

  return (
    <AuthSplitLayout
      aside={
        <form.Subscribe
          selector={(s) => ({
            mosqueName: s.values.mosqueName,
            slug: s.values.slug,
            mosqueAddress: s.values.mosqueAddress,
          })}
        >
          {(preview) => (
            <RegisterPreviewPanel
              mosqueName={preview.mosqueName}
              slug={preview.slug}
              mosqueAddress={preview.mosqueAddress}
            />
          )}
        </form.Subscribe>
      }
    >
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Daftarkan Masjid Baru</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {userEmail
            ? `Masjid baru akan ditambahkan ke akun ${userEmail} sebagai Admin/Ketua.`
            : "Buat ruang kerja masjid baru sekaligus akun Admin/Ketua pertama."}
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
          <form.Field name="mosqueName">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field className="gap-2" data-invalid={isInvalid}>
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
                <Field className="gap-2" data-invalid={isInvalid}>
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
                <Field className="gap-2" data-invalid={isInvalid}>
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
              <Separator className="my-1" />
              <form.Field name="adminName">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field className="gap-2" data-invalid={isInvalid}>
                      <FieldLabel htmlFor="a-name">Nama Admin / Ketua</FieldLabel>
                      <Input
                        id="a-name"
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
                      <FieldLabel htmlFor="a-email">Email Login</FieldLabel>
                      <Input
                        id="a-email"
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
                      <FieldLabel htmlFor="a-pw">Password (min. 8 karakter)</FieldLabel>
                      <Input
                        id="a-pw"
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
            </>
          )}

          {!userEmail && (
            <form.Field name="website">
              {(field) => (
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="m-website">Website</label>
                  <input
                    id="m-website"
                    name={field.name}
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={field.state.value ?? ""}
                    onChange={(e) => field.handleChange(e.target.value)}
                  />
                </div>
              )}
            </form.Field>
          )}

          {!userEmail && turnstileSiteKey && (
            <TurnstileWidget
              siteKey={turnstileSiteKey}
              resetKey={turnstileResetKey}
              onTokenChange={setTurnstileToken}
            />
          )}

          <form.Field name="acceptTerms">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid} className="gap-1.5 pt-1">
                  <div className="flex items-start gap-2.5">
                    <Checkbox
                      id="m-accept-terms"
                      checked={field.state.value}
                      onCheckedChange={(v) => field.handleChange(Boolean(v))}
                      onBlur={field.handleBlur}
                      aria-invalid={isInvalid}
                      className="mt-0.5"
                    />
                    <FieldLabel
                      htmlFor="m-accept-terms"
                      className="block text-sm font-normal leading-snug"
                    >
                      Saya menyetujui{" "}
                      <Link
                        to="/terms"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium underline underline-offset-4 hover:text-foreground"
                      >
                        Syarat &amp; Ketentuan
                      </Link>{" "}
                      serta{" "}
                      <Link
                        to="/privacy"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium underline underline-offset-4 hover:text-foreground"
                      >
                        Kebijakan Privasi
                      </Link>{" "}
                      Idarah.
                    </FieldLabel>
                  </div>
                  {isInvalid && <FieldError errors={field.state.meta.errors} />}
                </Field>
              );
            }}
          </form.Field>
        </FieldGroup>

        <form.Subscribe selector={(s) => s.values.acceptTerms}>
          {(acceptTerms) => (
            <Button
              type="submit"
              className="h-11 w-full rounded-full"
              disabled={
                busy || !acceptTerms || (!userEmail && Boolean(turnstileSiteKey) && !turnstileToken)
              }
            >
              {busy ? "Mendaftarkan..." : "Daftar Masjid Sekarang"}
            </Button>
          )}
        </form.Subscribe>
      </form>

      <div className="mt-6 text-center text-sm text-muted-foreground">
        {userEmail ? (
          <Link to="/app" className="underline underline-offset-4 hover:text-foreground">
            Kembali ke dashboard
          </Link>
        ) : (
          <p>
            Sudah punya akun pengurus?{" "}
            <Link
              to="/login"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            >
              Masuk di sini
            </Link>
          </p>
        )}
      </div>
    </AuthSplitLayout>
  );
}
