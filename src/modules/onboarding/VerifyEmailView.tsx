import { Link, useRouter } from "@tanstack/react-router";
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AuthEditorialShell } from "@/components/layout/PublicChrome";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useServerAction } from "@/hooks/use-server-action";
import { ROLE_LABELS } from "@/lib/rbac";
import type { MosqueRole } from "@/db/schema/core";
import { checkMosqueSlugAvailabilityFn, completeEmailVerificationFn } from "./server";

export type VerificationPreviewData =
  | { status: "INVALID" }
  | { status: "EXPIRED"; kind: "SAAS_REGISTER" | "INVITE_ACCEPT" }
  | { status: "ALREADY_REGISTERED"; email: string }
  | { status: "INVITE_UNAVAILABLE"; mosqueName: string }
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
    };

type SlugCheckStatus = "idle" | "checking" | "available" | "taken" | "invalid" | "error";

interface VerifyEmailViewProps {
  token: string;
  preview: VerificationPreviewData;
}

/** Halaman konfirmasi aktivasi akun email dengan pemulihan konflik slug langsung. */
export function VerifyEmailView({ token, preview }: VerifyEmailViewProps) {
  const router = useRouter();
  const { busy, error, run } = useServerAction();
  const [customError, setCustomError] = useState<string | null>(null);
  const [needsSlugChange, setNeedsSlugChange] = useState(
    preview.status === "VALID" && preview.kind === "SAAS_REGISTER" && preview.slugConflict
  );
  const [slugInput, setSlugInput] = useState(
    preview.status === "VALID" && preview.kind === "SAAS_REGISTER" ? preview.slug : ""
  );
  const [slugStatus, setSlugStatus] = useState<SlugCheckStatus>(
    preview.status === "VALID" && preview.kind === "SAAS_REGISTER" && preview.slugConflict
      ? "taken"
      : "idle"
  );
  const [slugMessage, setSlugMessage] = useState<string>(
    preview.status === "VALID" && preview.kind === "SAAS_REGISTER" && preview.slugConflict
      ? `Slug "${preview.slug}" sudah digunakan masjid lain. Silakan pilih slug baru.`
      : ""
  );
  const checkSeqRef = useRef(0);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  function handleSlugChange(rawValue: string) {
    const draft = rawValue.toLowerCase();
    setSlugInput(draft);

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    const trimmed = draft.trim();
    if (!trimmed) {
      checkSeqRef.current += 1;
      setSlugStatus("invalid");
      setSlugMessage("Slug masjid harus terdiri dari 3 hingga 64 karakter.");
      return;
    }

    const seq = ++checkSeqRef.current;
    setSlugStatus("checking");
    setSlugMessage("Memeriksa ketersediaan slug...");

    debounceTimerRef.current = window.setTimeout(() => {
      void checkMosqueSlugAvailabilityFn({ data: { token, slug: trimmed } })
        .then((res) => {
          if (seq !== checkSeqRef.current) return;
          if (res.available) {
            setSlugStatus("available");
            setSlugMessage(res.message);
          } else {
            setSlugStatus(res.reason === "TAKEN" ? "taken" : "invalid");
            setSlugMessage(res.message);
          }
        })
        .catch((err) => {
          if (seq !== checkSeqRef.current) return;
          setSlugStatus("error");
          setSlugMessage(
            err instanceof Error && err.message ? err.message : "Gagal memeriksa ketersediaan slug."
          );
        });
    }, 350);
  }

  if (preview.status !== "VALID") {
    let title = "Tautan Tidak Valid";
    let message = "Tautan verifikasi tidak ditemukan atau sudah pernah digunakan.";
    let ctaTo: "/login" | "/register" = "/register";
    let ctaLabel = "Daftar Masjid Baru";

    if (preview.status === "EXPIRED") {
      title = "Tautan Kedaluwarsa";
      message =
        preview.kind === "INVITE_ACCEPT"
          ? "Tautan verifikasi sudah kedaluwarsa. Buka kembali link undangan dari pengurus untuk mendaftar ulang."
          : "Tautan verifikasi sudah kedaluwarsa. Silakan lakukan pendaftaran kembali.";
      ctaTo = preview.kind === "INVITE_ACCEPT" ? "/login" : "/register";
      ctaLabel = preview.kind === "INVITE_ACCEPT" ? "Ke Halaman Login" : "Daftar Ulang";
    } else if (preview.status === "ALREADY_REGISTERED") {
      title = "Akun Sudah Aktif";
      message = `Email ${preview.email} sudah terdaftar dan aktif. Silakan masuk melalui halaman login.`;
      ctaTo = "/login";
      ctaLabel = "Masuk Sekarang";
    } else if (preview.status === "INVITE_UNAVAILABLE") {
      title = "Undangan Tidak Tersedia";
      message = `Link undangan untuk ${preview.mosqueName} sudah digunakan, kedaluwarsa, atau dicabut sebelum verifikasi selesai.`;
      ctaTo = "/login";
      ctaLabel = "Ke Halaman Login";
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
            className="mt-2 h-11 w-full rounded-full"
          >
            {ctaLabel}
          </Button>
        </div>
      </AuthEditorialShell>
    );
  }

  const isRegister = preview.kind === "SAAS_REGISTER";
  const submitBlocked = busy || (isRegister && needsSlugChange && slugStatus !== "available");
  const visibleError = customError ?? error;

  async function handleActivate() {
    setCustomError(null);
    const res = await run(
      () =>
        completeEmailVerificationFn({
          data: {
            token,
            ...(isRegister && needsSlugChange ? { slugOverride: slugInput.trim() } : {}),
          },
        }),
      { fallbackError: "Gagal mengaktifkan akun.", invalidate: false }
    );

    if (!res.ok) return;

    const outcome = res.data;
    if (outcome.ok) {
      await router.invalidate();
      await router.navigate({ to: `/app/${outcome.mosqueSlug}` });
      return;
    }

    if (outcome.code === "SLUG_TAKEN" || outcome.code === "INVALID_SLUG") {
      setNeedsSlugChange(true);
      setSlugStatus(outcome.code === "SLUG_TAKEN" ? "taken" : "invalid");
      setSlugMessage(outcome.message);
      setCustomError(outcome.message);
      return;
    }

    setCustomError(outcome.message);
  }

  return (
    <AuthEditorialShell maxWidth="md">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl border border-secondary/50 bg-secondary/25 text-foreground">
          <ShieldCheck className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">
            Konfirmasi Aktivasi Akun
          </h1>
          <p className="text-sm text-muted-foreground">
            {isRegister
              ? "Tekan tombol di bawah untuk mengaktifkan akun dan ruang kerja masjid Anda."
              : "Tekan tombol di bawah untuk mengaktifkan akun dan bergabung sebagai pengurus."}
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-2 rounded-xl border border-border bg-muted/40 p-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">Nama</span>
          <span className="font-medium text-foreground">{preview.name}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">Email</span>
          <span className="truncate font-medium text-foreground">{preview.email}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">Masjid</span>
          <span className="font-medium text-foreground">{preview.mosqueName}</span>
        </div>
        {preview.kind === "INVITE_ACCEPT" ? (
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Peran</span>
            <Badge variant="secondary">{ROLE_LABELS[preview.role]}</Badge>
          </div>
        ) : (
          !needsSlugChange && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Slug Publik</span>
              <code className="text-xs font-medium text-foreground">/{preview.slug}</code>
            </div>
          )
        )}
      </div>

      <form
        noValidate
        className="mt-6 flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          void handleActivate();
        }}
      >
        {visibleError && <Alert variant="destructive">{visibleError}</Alert>}

        {isRegister && needsSlugChange && (
          <Field
            className="gap-2"
            data-invalid={slugStatus === "taken" || slugStatus === "invalid"}
          >
            <FieldLabel htmlFor="verify-slug">Pilih Slug URL Publik Baru</FieldLabel>
            <Input
              id="verify-slug"
              placeholder="masjid-al-ikhlas-bandung"
              value={slugInput}
              onChange={(e) => handleSlugChange(e.target.value)}
              aria-invalid={slugStatus === "taken" || slugStatus === "invalid"}
              autoComplete="off"
            />
            <FieldDescription className="text-xs">
              Halaman publik akan tersedia di <code>/{slugInput.trim() || "nama-masjid"}</code>
            </FieldDescription>
            {slugStatus !== "idle" && (
              <p
                className={
                  slugStatus === "available"
                    ? "flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400"
                    : slugStatus === "checking"
                      ? "flex items-center gap-1.5 text-xs text-muted-foreground"
                      : "flex items-center gap-1.5 text-xs text-destructive"
                }
              >
                {slugStatus === "checking" && (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                )}
                {slugStatus === "available" && (
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                )}
                {(slugStatus === "taken" || slugStatus === "invalid" || slugStatus === "error") && (
                  <AlertCircle className="size-3.5" aria-hidden="true" />
                )}
                <span>{slugMessage}</span>
              </p>
            )}
          </Field>
        )}

        <Button type="submit" className="h-11 w-full rounded-full" disabled={submitBlocked}>
          {busy ? "Mengaktifkan..." : "Aktifkan Akun"}
        </Button>
      </form>
    </AuthEditorialShell>
  );
}
