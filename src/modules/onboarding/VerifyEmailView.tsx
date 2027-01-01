import { useForm } from "@tanstack/react-form";
import { Link, useRouter } from "@tanstack/react-router";
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { AuthEditorialShell } from "@/components/layout/PublicChrome";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { useServerAction } from "@/hooks/use-server-action";
import { ROLE_LABELS } from "@/lib/rbac";
import type { MosqueRole } from "@/db/schema/core";
import { completeDirectVerificationFormSchema } from "./schemas";
import { completeEmailVerificationFn } from "./server";
import { useSlugAvailability } from "./use-slug-availability";

export type VerificationPreviewData =
  | { status: "INVALID" }
  | {
      status: "EXPIRED";
      kind: "SAAS_REGISTER" | "INVITE_ACCEPT" | "DIRECT_CREATE" | "EMAIL_CHANGE";
    }
  | { status: "ALREADY_REGISTERED"; email: string }
  | { status: "EMAIL_TAKEN"; newEmail: string }
  | { status: "INVITE_UNAVAILABLE"; mosqueName: string }
  | {
      status: "VALID";
      kind: "EMAIL_CHANGE";
      name: string;
      currentEmail: string;
      newEmail: string;
      expiresAt: string;
    }
  | {
      status: "VALID";
      kind: "SAAS_REGISTER";
      email: string;
      name: string;
      mosqueName: string;
      slug: string;
      slugConflict: boolean;
      expiresAt: string;
    }
  | {
      status: "VALID";
      kind: "INVITE_ACCEPT";
      email: string;
      name: string;
      mosqueName: string;
      role: MosqueRole;
      expiresAt: string;
    }
  | {
      status: "VALID";
      kind: "DIRECT_CREATE";
      email: string;
      name: string;
      mosqueName: string;
      role: MosqueRole;
      departmentName: string | null;
      expiresAt: string;
    };

interface VerifyEmailViewProps {
  token: string;
  preview: VerificationPreviewData;
}

/** Halaman konfirmasi aktivasi akun email dengan pemulihan konflik slug langsung. */
export function VerifyEmailView({ token, preview }: VerifyEmailViewProps) {
  const router = useRouter();
  const { busy, run } = useServerAction();
  const initialSlugConflict =
    preview.status === "VALID" && preview.kind === "SAAS_REGISTER" && preview.slugConflict;
  const [needsSlugChange, setNeedsSlugChange] = useState(initialSlugConflict);
  const [slugInput, setSlugInput] = useState(
    preview.status === "VALID" && preview.kind === "SAAS_REGISTER" ? preview.slug : ""
  );
  const slugAvailability = useSlugAvailability({
    token,
    debounceMs: 500,
    initialStatus: initialSlugConflict ? "taken" : "idle",
    initialMessage: initialSlugConflict
      ? `Slug "${preview.slug}" sudah digunakan masjid lain. Silakan pilih slug baru.`
      : "",
  });

  function handleSlugChange(rawValue: string) {
    const draft = rawValue.toLowerCase();
    setSlugInput(draft);
    slugAvailability.scheduleCheck(draft);
  }

  if (preview.status !== "VALID") {
    let title = "Tautan Tidak Valid";
    let message = "Tautan verifikasi tidak ditemukan atau sudah pernah digunakan.";
    let ctaTo: "/login" | "/register" = "/register";
    let ctaLabel = "Daftar Masjid Baru";

    if (preview.status === "EXPIRED") {
      title = "Tautan Kedaluwarsa";
      if (preview.kind === "EMAIL_CHANGE") {
        message =
          "Tautan verifikasi perubahan email sudah kedaluwarsa. Silakan ajukan ulang dari halaman Profil Saya.";
        ctaTo = "/login";
        ctaLabel = "Ke Halaman Masuk";
      } else if (preview.kind === "DIRECT_CREATE") {
        message =
          "Tautan verifikasi sudah kedaluwarsa. Minta Admin/Ketua masjid untuk membuat ulang akun Anda.";
        ctaTo = "/login";
        ctaLabel = "Ke Halaman Masuk";
      } else if (preview.kind === "INVITE_ACCEPT") {
        message =
          "Tautan verifikasi sudah kedaluwarsa. Buka kembali tautan undangan dari pengurus untuk mendaftar ulang.";
        ctaTo = "/login";
        ctaLabel = "Ke Halaman Masuk";
      } else {
        message = "Tautan verifikasi sudah kedaluwarsa. Silakan lakukan pendaftaran kembali.";
        ctaTo = "/register";
        ctaLabel = "Daftar Ulang";
      }
    } else if (preview.status === "EMAIL_TAKEN") {
      title = "Email Sudah Digunakan";
      message = `Alamat email ${preview.newEmail} sudah digunakan oleh akun lain. Silakan gunakan alamat email yang berbeda.`;
      ctaTo = "/login";
      ctaLabel = "Ke Halaman Masuk";
    } else if (preview.status === "ALREADY_REGISTERED") {
      title = "Akun Sudah Aktif";
      message = `Email ${preview.email} sudah terdaftar dan aktif. Silakan masuk melalui halaman masuk.`;
      ctaTo = "/login";
      ctaLabel = "Masuk Sekarang";
    } else if (preview.status === "INVITE_UNAVAILABLE") {
      title = "Undangan Tidak Tersedia";
      message = `Tautan undangan untuk ${preview.mosqueName} sudah digunakan, kedaluwarsa, atau dicabut sebelum verifikasi selesai.`;
      ctaTo = "/login";
      ctaLabel = "Ke Halaman Masuk";
    }

    return (
      <AuthEditorialShell maxWidth="md">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <AlertCircle className="size-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">{title}</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">{message}</p>
          </div>
          <Button
            render={<Link to={ctaTo} />}
            nativeButton={false}
            variant="outline"
            className="mt-2 h-11 w-full"
          >
            {ctaLabel}
          </Button>
        </div>
      </AuthEditorialShell>
    );
  }

  const isRegister = preview.kind === "SAAS_REGISTER";
  const isDirectCreate = preview.kind === "DIRECT_CREATE";
  const isEmailChange = preview.kind === "EMAIL_CHANGE";
  const submitBlocked =
    busy || (isRegister && needsSlugChange && slugAvailability.status !== "available");

  async function handleActivate() {
    const res = await run(
      () =>
        completeEmailVerificationFn({
          data: {
            token,
            ...(isRegister && needsSlugChange ? { slugOverride: slugInput.trim() } : {}),
          },
        }),
      {
        fallbackError: isEmailChange
          ? "Gagal memperbarui alamat email."
          : "Gagal mengaktifkan akun.",
        invalidate: false,
      }
    );

    if (!res.ok) {
      toast.add({
        type: "error",
        title: isEmailChange ? "Gagal memperbarui email" : "Gagal mengaktifkan akun",
        description: res.error,
      });
      return;
    }

    const outcome = res.data;
    if (outcome.ok) {
      if (outcome.kind === "EMAIL_CHANGE") {
        if (outcome.isLoggedInSameUser) {
          toast.add({
            type: "success",
            title: "Alamat email diperbarui",
            description: "Alamat email akun Anda berhasil diperbarui.",
          });
          await router.invalidate();
          await router.navigate({
            to: outcome.redirectSlug ? `/app/${outcome.redirectSlug}/profil` : "/app",
          });
        } else {
          toast.add({
            type: "success",
            title: "Alamat email diperbarui",
            description: "Silakan masuk menggunakan alamat email baru Anda.",
          });
          await router.navigate({ to: "/login" });
        }
        return;
      }

      toast.add({
        type: "success",
        title: isRegister ? "Akun dan masjid aktif" : "Undangan diterima",
        description: isRegister ? "Selamat datang di Idarah." : "Akun pengurus Anda telah aktif.",
      });
      await router.invalidate();
      await router.navigate({ to: `/app/${outcome.mosqueSlug}` });
      return;
    }

    if (outcome.code === "SLUG_TAKEN" || outcome.code === "INVALID_SLUG") {
      setNeedsSlugChange(true);
      slugAvailability.setExternalState(
        outcome.code === "SLUG_TAKEN" ? "taken" : "invalid",
        outcome.message
      );
    }

    toast.add({
      type: "error",
      title: isEmailChange ? "Perubahan email belum berhasil" : "Aktivasi belum berhasil",
      description: outcome.message,
    });
  }

  return (
    <AuthEditorialShell maxWidth="md">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl border border-secondary/50 bg-secondary/25 text-foreground">
          <ShieldCheck className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">
            {isEmailChange ? "Konfirmasi Perubahan Email" : "Konfirmasi Aktivasi Akun"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isEmailChange
              ? "Tekan tombol di bawah untuk memperbarui alamat email akun Anda. Sesi di perangkat lain akan otomatis dikeluarkan."
              : isRegister
                ? "Tekan tombol di bawah untuk mengaktifkan akun dan ruang kerja masjid Anda."
                : isDirectCreate
                  ? "Atur kata sandi baru untuk memverifikasi email dan mengaktifkan akun pengurus Anda."
                  : "Tekan tombol di bawah untuk mengaktifkan akun dan bergabung sebagai pengurus."}
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-2 rounded-xl border border-border bg-muted/40 p-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">Nama</span>
          <span className="font-medium text-foreground">{preview.name}</span>
        </div>
        {preview.kind === "EMAIL_CHANGE" ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Email Saat Ini</span>
              <span className="truncate font-medium text-foreground">{preview.currentEmail}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Email Baru</span>
              <span className="truncate font-medium text-foreground">{preview.newEmail}</span>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Email</span>
              <span className="truncate font-medium text-foreground">{preview.email}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Masjid</span>
              <span className="font-medium text-foreground">{preview.mosqueName}</span>
            </div>
            {preview.kind === "INVITE_ACCEPT" || preview.kind === "DIRECT_CREATE" ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Peran</span>
                  <Badge variant="secondary">{ROLE_LABELS[preview.role]}</Badge>
                </div>
                {preview.kind === "DIRECT_CREATE" &&
                  preview.role === "KOORDINATOR_BIDANG" &&
                  preview.departmentName && (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">Bidang</span>
                      <Badge variant="outline">{preview.departmentName}</Badge>
                    </div>
                  )}
              </>
            ) : (
              !needsSlugChange && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Slug Publik</span>
                  <code className="text-xs font-medium text-foreground">/{preview.slug}</code>
                </div>
              )
            )}
          </>
        )}
      </div>

      {isDirectCreate ? (
        <DirectCreateActivationForm token={token} />
      ) : (
        <form
          noValidate
          className="mt-6 flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            void handleActivate();
          }}
        >
          {isRegister && needsSlugChange && (
            <Field
              className="gap-2"
              data-invalid={
                slugAvailability.status === "taken" || slugAvailability.status === "invalid"
              }
            >
              <FieldLabel htmlFor="verify-slug">Pilih Slug URL Publik Baru</FieldLabel>
              <Input
                id="verify-slug"
                placeholder="masjid-al-ikhlas-bandung"
                value={slugInput}
                onChange={(e) => handleSlugChange(e.target.value)}
                aria-invalid={
                  slugAvailability.status === "taken" || slugAvailability.status === "invalid"
                }
                autoComplete="off"
              />
              <FieldDescription className="text-xs">
                Halaman publik akan tersedia di <code>/{slugInput.trim() || "nama-masjid"}</code>
              </FieldDescription>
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
            </Field>
          )}

          <Button type="submit" className="h-11 w-full" disabled={submitBlocked}>
            {isEmailChange
              ? busy
                ? "Memperbarui..."
                : "Konfirmasi Perubahan Email"
              : busy
                ? "Mengaktifkan..."
                : "Aktifkan Akun"}
          </Button>
        </form>
      )}
    </AuthEditorialShell>
  );
}

function DirectCreateActivationForm({ token }: { token: string }) {
  const router = useRouter();
  const { busy, run } = useServerAction();

  const form = useForm({
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
    validators: {
      onSubmit: completeDirectVerificationFormSchema,
    },
    onSubmit: async ({ value }) => {
      const res = await run(
        () =>
          completeEmailVerificationFn({
            data: {
              token,
              password: value.password,
            },
          }),
        { fallbackError: "Gagal mengaktifkan akun.", invalidate: false }
      );

      if (!res.ok) {
        toast.add({
          type: "error",
          title: "Gagal mengaktifkan akun",
          description: res.error,
        });
        return;
      }

      const outcome = res.data;
      if (outcome.ok && outcome.kind === "REGISTRATION") {
        toast.add({
          type: "success",
          title: "Akun berhasil diaktifkan",
          description: "Kata sandi telah disimpan dan akun Anda siap digunakan.",
        });
        await router.invalidate();
        await router.navigate({ to: `/app/${outcome.mosqueSlug}` });
        return;
      }

      if (outcome.ok) {
        return;
      }

      toast.add({
        type: "error",
        title: "Gagal mengaktifkan akun",
        description: outcome.message,
      });
    },
  });

  return (
    <form
      noValidate
      className="mt-6 flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void form.handleSubmit();
      }}
    >
      <FieldGroup className="gap-4">
        <form.Field name="password">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field className="gap-2" data-invalid={isInvalid}>
                <FieldLabel htmlFor="direct-new-password">
                  Kata Sandi Baru (min. 8 karakter)
                </FieldLabel>
                <Input
                  id="direct-new-password"
                  type="password"
                  autoComplete="new-password"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={isInvalid}
                  disabled={busy}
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
                <FieldLabel htmlFor="direct-confirm-password">Ulangi Kata Sandi Baru</FieldLabel>
                <Input
                  id="direct-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={isInvalid}
                  disabled={busy}
                />
                {isInvalid && <FieldError errors={field.state.meta.errors} />}
              </Field>
            );
          }}
        </form.Field>
      </FieldGroup>

      <Button type="submit" className="h-11 w-full" disabled={busy}>
        {busy ? "Mengaktifkan..." : "Aktifkan Akun"}
      </Button>
    </form>
  );
}
