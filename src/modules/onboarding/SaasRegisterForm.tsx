import { useForm } from "@tanstack/react-form";
import { Link, useRouter } from "@tanstack/react-router";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import type { z } from "zod";
import { AuthSplitLayout } from "@/components/layout/PublicChrome";
import { TurnstileWidget } from "@/components/turnstile-widget";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/components/ui/toast";
import { useServerAction } from "@/hooks/use-server-action";
import { RegisterPreviewPanel } from "./AuthShowcasePanels";
import { PendingVerificationNotice } from "./PendingVerificationNotice";
import { createRegisterSaasFormSchema, type registerSaasFormSchema } from "./schemas";
import { registerSaasMosqueFn } from "./server";
import { useSlugAvailability } from "./use-slug-availability";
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
  userEmailVerified?: boolean;
  activeMosqueCount?: number;
  maxMosques?: number;
  canAddMosque?: boolean;
  turnstileSiteKey?: string | null;
}

export function SaasRegisterForm({
  userEmail,
  userEmailVerified = true,
  activeMosqueCount = 0,
  maxMosques = 3,
  canAddMosque = true,
  turnstileSiteKey = null,
}: SaasRegisterFormProps) {
  const router = useRouter();
  const { busy, run } = useServerAction();
  const slugEditedRef = useRef(false);
  const [pending, setPending] = useState<PendingVerificationResponse | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const slugAvailability = useSlugAvailability({ debounceMs: 500 });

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
        toast.add({
          type: "error",
          title: "Gagal mendaftarkan masjid",
          description: outcome.error,
        });
        if (!userEmail && turnstileSiteKey) {
          setTurnstileResetKey((prev) => prev + 1);
        }
        return;
      }
      if (outcome.data.status === "PENDING_VERIFICATION") {
        toast.add({
          type: "success",
          title: "Email verifikasi terkirim",
          description: "Periksa kotak masuk Anda untuk mengaktifkan akun dan masjid.",
        });
        setPending(outcome.data);
        return;
      }
      toast.add({
        type: "success",
        title: "Masjid berhasil didaftarkan",
        description: `${outcome.data.mosqueName} siap dikelola.`,
      });
      await router.invalidate();
      await router.navigate({ to: `/app/${outcome.data.mosqueSlug}` });
    },
  });

  if (userEmail) {
    let blockedTitle: string | null = null;
    let blockedMessage: string | null = null;

    if (!userEmailVerified) {
      blockedTitle = "Email Belum Terverifikasi";
      blockedMessage = `Alamat email ${userEmail} harus terverifikasi sebelum menambahkan masjid baru.`;
    } else if (!canAddMosque) {
      blockedTitle = "Akses Dibatasi";
      blockedMessage = "Penambahan masjid baru hanya tersedia untuk akun dengan peran Admin/Ketua.";
    } else if (activeMosqueCount >= maxMosques) {
      blockedTitle = "Batas Masjid Tercapai";
      blockedMessage = `Akun ${userEmail} sudah tergabung di ${activeMosqueCount}/${maxMosques} masjid aktif. Anda tidak dapat menambahkan masjid baru lagi.`;
    }

    if (blockedTitle && blockedMessage) {
      return (
        <AuthSplitLayout aside={<RegisterPreviewPanel mosqueName="" slug="" mosqueAddress="" />}>
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
              <AlertCircle className="size-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">
                {blockedTitle}
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">{blockedMessage}</p>
            </div>
            <Button
              render={<Link to="/app" />}
              nativeButton={false}
              variant="outline"
              className="mt-2 h-11 w-full"
            >
              Kembali ke Dashboard
            </Button>
          </div>
        </AuthSplitLayout>
      );
    }
  }

  if (pending) {
    return (
      <AuthSplitLayout
        aside={<RegisterPreviewPanel mosqueName={pending.mosqueName} slug="" mosqueAddress="" />}
      >
        <PendingVerificationNotice pending={pending} />
      </AuthSplitLayout>
    );
  }

  const slugBlocked =
    slugAvailability.status === "checking" ||
    slugAvailability.status === "taken" ||
    slugAvailability.status === "invalid";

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
            ? `Masjid baru akan ditambahkan ke akun ${userEmail} sebagai Admin/Ketua (${activeMosqueCount}/${maxMosques} masjid aktif).`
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
                        const draft = toSlugDraft(val);
                        form.setFieldValue("slug", draft);
                        slugAvailability.scheduleCheck(draft);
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
              const fieldInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              const slugConflict =
                slugAvailability.status === "taken" || slugAvailability.status === "invalid";
              const isInvalid = fieldInvalid || slugConflict;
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
                      const next = e.target.value.toLowerCase();
                      field.handleChange(next);
                      slugAvailability.scheduleCheck(next);
                    }}
                    aria-invalid={isInvalid}
                    autoComplete="off"
                  />
                  <form.Subscribe selector={(s) => s.values.slug}>
                    {(slug) => (
                      <FieldDescription className="text-xs">
                        Halaman publik akan tersedia di <code>/{slug || "nama-masjid"}</code>
                      </FieldDescription>
                    )}
                  </form.Subscribe>
                  {slugAvailability.status !== "idle" && (
                    <p
                      className={
                        slugAvailability.status === "available"
                          ? "flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400"
                          : slugAvailability.status === "checking"
                            ? "flex items-center gap-1.5 text-xs text-muted-foreground"
                            : "flex items-center gap-1.5 text-xs text-destructive"
                      }
                    >
                      {slugAvailability.status === "checking" && (
                        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      )}
                      {slugAvailability.status === "available" && (
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      )}
                      {(slugAvailability.status === "taken" ||
                        slugAvailability.status === "invalid" ||
                        slugAvailability.status === "error") && (
                        <AlertCircle className="size-3.5" aria-hidden="true" />
                      )}
                      <span>{slugAvailability.message}</span>
                    </p>
                  )}
                  {fieldInvalid && <FieldError errors={field.state.meta.errors} />}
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
                      <FieldLabel htmlFor="a-email">Email</FieldLabel>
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
                      <FieldLabel htmlFor="a-pw">Kata Sandi (min. 8 karakter)</FieldLabel>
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
              className="h-11 w-full"
              disabled={
                busy ||
                !acceptTerms ||
                slugBlocked ||
                (!userEmail && Boolean(turnstileSiteKey) && !turnstileToken)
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
