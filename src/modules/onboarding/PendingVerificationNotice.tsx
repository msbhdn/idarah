import { Link } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useServerAction } from "@/hooks/use-server-action";
import { resendVerificationEmailFn } from "./server";
import type { PendingVerificationResponse } from "./verification-service";

export interface PendingVerificationNoticeProps {
  pending: PendingVerificationResponse;
  heading?: string;
}

/** Tampilan tunggu verifikasi email lengkap dengan tombol kirim ulang dan hitung mundur jeda. */
export function PendingVerificationNotice({
  pending,
  heading = "Periksa Email Anda",
}: PendingVerificationNoticeProps) {
  const [cooldown, setCooldown] = useState(pending.resendCooldownSeconds);
  const [remainingResends, setRemainingResends] = useState(pending.maxResends);
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, error, run } = useServerAction();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function handleResend() {
    setNotice(null);
    const res = await run(() => resendVerificationEmailFn({ data: { email: pending.email } }), {
      fallbackError: "Gagal mengirim ulang email verifikasi.",
      invalidate: false,
    });
    if (res.ok) {
      setCooldown(res.data.cooldownSeconds);
      setRemainingResends(res.data.remainingResends);
      setNotice("Tautan verifikasi baru telah dikirim. Tautan sebelumnya tidak berlaku lagi.");
    }
  }

  const resendDisabled = busy || cooldown > 0 || remainingResends <= 0;

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl border border-secondary/50 bg-secondary/25 text-foreground">
        <MailCheck className="size-6" aria-hidden="true" />
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">{heading}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Kami telah mengirimkan tautan verifikasi ke{" "}
          <strong className="text-foreground">{pending.email}</strong> untuk{" "}
          <strong className="text-foreground">{pending.mosqueName}</strong>.
        </p>
      </div>

      <div className="w-full space-y-2 rounded-xl border border-border bg-muted/40 p-4 text-left text-xs leading-relaxed text-muted-foreground">
        <p>Tautan berlaku selama 1 jam dan hanya dapat digunakan satu kali.</p>
        <p>
          Akun Anda belum dibuat sampai Anda membuka tautan di email dan menekan tombol aktivasi.
          Jika belum terlihat di kotak masuk, periksa folder spam atau promosi.
        </p>
      </div>

      {error && (
        <Alert variant="destructive" className="w-full text-left">
          {error}
        </Alert>
      )}
      {notice && <Alert className="w-full text-left">{notice}</Alert>}

      <div className="flex w-full flex-col gap-3">
        <Button
          type="button"
          className="h-11 w-full rounded-full"
          disabled={resendDisabled}
          onClick={() => void handleResend()}
        >
          {busy
            ? "Mengirim ulang..."
            : remainingResends <= 0
              ? "Batas Kirim Ulang Tercapai"
              : cooldown > 0
                ? `Kirim Ulang Email (${cooldown}d)`
                : "Kirim Ulang Email"}
        </Button>

        {remainingResends > 0 && (
          <p className="text-xs text-muted-foreground">
            Sisa kesempatan kirim ulang: {remainingResends} dari {pending.maxResends}
          </p>
        )}

        <Button
          render={<Link to="/login" />}
          nativeButton={false}
          variant="outline"
          className="h-11 w-full rounded-full"
        >
          Ke Halaman Login
        </Button>
      </div>
    </div>
  );
}
