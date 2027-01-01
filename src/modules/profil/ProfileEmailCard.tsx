import { useForm } from "@tanstack/react-form";
import { MailCheck } from "lucide-react";
import { useEffect, useState } from "react";
import type { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { useServerAction } from "@/hooks/use-server-action";
import { formatDateTime } from "@/lib/format";
import { requestEmailChangeFormSchema } from "./schemas";
import {
  cancelEmailChangeFn,
  requestEmailChangeFn,
  resendEmailChangeVerificationFn,
} from "./server";
import type { UserProfileData } from "./types";

interface ProfileEmailCardProps {
  mode: UserProfileData["mode"];
  currentEmail: string;
  emailVerified: boolean;
  pendingEmailChange: UserProfileData["pendingEmailChange"];
}

/** Kartu pengaturan alamat email dan status verifikasi perubahan email pengguna. */
export function ProfileEmailCard({
  mode,
  currentEmail,
  emailVerified,
  pendingEmailChange,
}: ProfileEmailCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Alamat Email</CardTitle>
        <CardDescription>
          {mode === "saas"
            ? "Alamat email digunakan untuk masuk ke akun Anda. Perubahan email memerlukan konfirmasi tautan verifikasi yang dikirim ke email baru."
            : "Alamat email digunakan untuk masuk ke akun Anda. Mengubah email akan langsung berlaku dan mengeluarkan sesi di perangkat lain."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 p-3">
          <div className="space-y-0.5">
            <p className="text-xs text-muted-foreground">Email Aktif</p>
            <p className="text-sm font-medium break-all">{currentEmail}</p>
          </div>
          {emailVerified && <Badge variant="secondary">Terverifikasi</Badge>}
        </div>

        {mode === "saas" && pendingEmailChange && (
          <PendingEmailChangePanel
            key={`${pendingEmailChange.newEmail}|${pendingEmailChange.expiresAt}`}
            pending={pendingEmailChange}
          />
        )}

        <ProfileEmailForm
          key={`${currentEmail}|${pendingEmailChange?.newEmail ?? "none"}`}
          mode={mode}
        />
      </CardContent>
    </Card>
  );
}

interface PendingEmailChangePanelProps {
  pending: NonNullable<UserProfileData["pendingEmailChange"]>;
}

function PendingEmailChangePanel({ pending }: PendingEmailChangePanelProps) {
  const { busy, run } = useServerAction();
  const [activeAction, setActiveAction] = useState<"resend" | "cancel" | null>(null);
  const [cooldown, setCooldown] = useState(pending.cooldownSeconds);

  const hasCooldown = cooldown > 0;

  useEffect(() => {
    if (!hasCooldown) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasCooldown]);

  async function handleResend() {
    setActiveAction("resend");
    const res = await run(() => resendEmailChangeVerificationFn(), {
      fallbackError: "Gagal mengirim ulang email verifikasi.",
    });
    setActiveAction(null);

    if (!res.ok) {
      toast.add({
        type: "error",
        title: "Gagal mengirim ulang email",
        description: res.error,
      });
      return;
    }

    setCooldown(res.data.cooldownSeconds);
    toast.add({
      type: "success",
      title: "Tautan verifikasi dikirim ulang",
      description: "Tautan baru telah dikirim ke email baru Anda.",
    });
  }

  async function handleCancel() {
    setActiveAction("cancel");
    const res = await run(() => cancelEmailChangeFn(), {
      fallbackError: "Gagal membatalkan perubahan email.",
    });
    setActiveAction(null);

    if (!res.ok) {
      toast.add({
        type: "error",
        title: "Gagal membatalkan perubahan",
        description: res.error,
      });
      return;
    }

    toast.add({
      type: "success",
      title: "Perubahan email dibatalkan",
      description: "Permintaan perubahan email telah dibatalkan.",
    });
  }

  const isResending = busy && activeAction === "resend";
  const resendDisabled = busy || cooldown > 0 || pending.remainingResends <= 0;
  const resendLabel = isResending
    ? "Mengirim..."
    : pending.remainingResends <= 0
      ? "Batas Tercapai"
      : cooldown > 0
        ? `Kirim Ulang (${cooldown}d)`
        : "Kirim Ulang";

  return (
    <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-4">
      <div className="flex items-start gap-2.5">
        <MailCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <div className="space-y-1 text-sm">
          <p>
            Menunggu verifikasi untuk <strong className="break-all">{pending.newEmail}</strong>.
          </p>
          <p className="text-xs text-muted-foreground">
            Berlaku hingga {formatDateTime(pending.expiresAt)}.
            {pending.remainingResends > 0 &&
              ` Sisa kirim ulang: ${pending.remainingResends} dari ${pending.maxResends} kali.`}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={resendDisabled}
          onClick={() => void handleResend()}
        >
          {resendLabel}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => void handleCancel()}
        >
          Batalkan
        </Button>
      </div>
    </div>
  );
}

function ProfileEmailForm({ mode }: { mode: UserProfileData["mode"] }) {
  const { busy, run } = useServerAction();
  const defaultValues: z.input<typeof requestEmailChangeFormSchema> = {
    newEmail: "",
    currentPassword: "",
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: requestEmailChangeFormSchema,
    },
    onSubmit: async ({ value }) => {
      const res = await run(
        () =>
          requestEmailChangeFn({
            data: {
              newEmail: value.newEmail,
              currentPassword: value.currentPassword,
            },
          }),
        { fallbackError: "Gagal memperbarui alamat email." }
      );

      if (!res.ok) {
        toast.add({
          type: "error",
          title: "Gagal memperbarui email",
          description: res.error,
        });
        return;
      }

      if (res.data.status === "PENDING_VERIFICATION") {
        toast.add({
          type: "success",
          title: "Tautan verifikasi terkirim",
          description: "Periksa kotak masuk email baru Anda untuk mengonfirmasi perubahan.",
        });
        return;
      }

      toast.add({
        type: "success",
        title: "Alamat email diperbarui",
        description: "Alamat email akun Anda berhasil diperbarui.",
      });
    },
  });

  const submitLabel =
    mode === "saas"
      ? busy
        ? "Mengirim..."
        : "Kirim Tautan Verifikasi"
      : busy
        ? "Menyimpan..."
        : "Perbarui Email";

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <FieldGroup className="gap-4">
        <form.Field name="newEmail">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="profile-new-email">Alamat Email Baru</FieldLabel>
                <Input
                  id="profile-new-email"
                  type="email"
                  autoComplete="email"
                  value={field.state.value}
                  disabled={busy}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={isInvalid}
                />
                {isInvalid && <FieldError errors={field.state.meta.errors} />}
              </Field>
            );
          }}
        </form.Field>

        <form.Field name="currentPassword">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="profile-email-current-password">
                  Kata Sandi Saat Ini
                </FieldLabel>
                <Input
                  id="profile-email-current-password"
                  type="password"
                  autoComplete="current-password"
                  value={field.state.value}
                  disabled={busy}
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

      <div className="flex justify-end">
        <Button type="submit" disabled={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
