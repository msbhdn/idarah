import { MailCheck, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { useServerAction } from "@/hooks/use-server-action";
import { formatDateTime } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/rbac";
import type { PengurusPendingDirectItem } from "@/types/pengurus";
import { cancelDirectAccountVerificationFn, resendDirectAccountVerificationFn } from "./server";

const RESEND_COOLDOWN_SECONDS = 60;

function getRemainingCooldownSeconds(lastSentAt: string | Date, nowMs: number): number {
  const sentMs = lastSentAt instanceof Date ? lastSentAt.getTime() : new Date(lastSentAt).getTime();
  if (Number.isNaN(sentMs)) return 0;
  const remainingMs = sentMs + RESEND_COOLDOWN_SECONDS * 1000 - nowMs;
  if (remainingMs <= 0) return 0;
  return Math.min(RESEND_COOLDOWN_SECONDS, Math.ceil(remainingMs / 1000));
}

interface PendingDirectAccountsTableProps {
  slug?: string;
  canManage: boolean;
  items: PengurusPendingDirectItem[];
}

export function PendingDirectAccountsTable({
  slug,
  canManage,
  items,
}: PendingDirectAccountsTableProps) {
  const [cancelTarget, setCancelTarget] = useState<PengurusPendingDirectItem | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const { busy, run } = useServerAction();

  const hasActiveCooldown = items.some(
    (item) => getRemainingCooldownSeconds(item.lastSentAt, now) > 0
  );

  useEffect(() => {
    if (!hasActiveCooldown) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hasActiveCooldown]);

  async function handleResend(item: PengurusPendingDirectItem) {
    setResendingId(item.id);
    try {
      const res = await run(
        () => resendDirectAccountVerificationFn({ data: { slug, pendingId: item.id } }),
        { fallbackError: "Gagal mengirim ulang email verifikasi." }
      );

      if (res.ok) {
        setNow(Date.now());
        toast.add({
          type: "success",
          title: "Email verifikasi dikirim ulang",
          description: `Tautan baru telah dikirim ke ${res.data.email}.`,
        });
        return;
      }

      toast.add({
        type: "error",
        title: "Gagal mengirim ulang email",
        description: res.error,
      });
    } finally {
      setResendingId(null);
    }
  }

  async function handleConfirmCancel() {
    if (!cancelTarget) return;

    const res = await run(
      () => cancelDirectAccountVerificationFn({ data: { slug, pendingId: cancelTarget.id } }),
      { fallbackError: "Gagal membatalkan verifikasi akun." }
    );

    if (res.ok) {
      toast.add({
        type: "success",
        title: "Verifikasi akun dibatalkan",
        description: `Permintaan verifikasi untuk ${cancelTarget.email} telah dihapus.`,
      });
      setCancelTarget(null);
      return;
    }

    toast.add({
      type: "error",
      title: "Gagal membatalkan verifikasi",
      description: res.error,
    });
  }

  return (
    <>
      <ScrollArea className="w-full rounded-xl border shadow-xs">
        <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
          {items.length === 0 ? (
            <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
              <p className="text-sm">Belum ada akun pengurus yang menunggu verifikasi.</p>
              <p className="text-xs text-muted-foreground">
                Akun yang dibuat melalui tombol Buat Akun Langsung akan tampil di sini hingga
                pengurus mengaktifkan emailnya.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-52">Pengurus</TableHead>
                  <TableHead className="min-w-44">Role Akses</TableHead>
                  <TableHead className="min-w-40">Berlaku Hingga</TableHead>
                  {canManage && <TableHead className="w-56 text-right">Aksi</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => {
                  const exhausted = item.resendCount >= item.maxResends;
                  const cooldown = getRemainingCooldownSeconds(item.lastSentAt, now);
                  const isResending = resendingId === item.id;
                  const resendDisabled = busy || exhausted || cooldown > 0;
                  const resendLabel = exhausted
                    ? `Batas ${item.maxResends}x`
                    : cooldown > 0
                      ? `Kirim Ulang (${cooldown}s)`
                      : "Kirim Ulang";

                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex flex-col gap-0.5">
                          <span className="font-medium">{item.name}</span>
                          <span className="text-xs text-muted-foreground">{item.email}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1">
                          <Badge variant="secondary">{ROLE_LABELS[item.role]}</Badge>
                          {item.departmentName && (
                            <Badge variant="outline">{item.departmentName}</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-0.5 whitespace-nowrap">
                          <span className="text-xs text-muted-foreground">
                            {formatDateTime(item.expiresAt)}
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            Kirim ulang {item.resendCount}/{item.maxResends}
                          </span>
                        </div>
                      </TableCell>
                      {canManage && (
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="outline"
                              size="xs"
                              disabled={resendDisabled}
                              onClick={() => void handleResend(item)}
                              aria-label={`Kirim ulang verifikasi ke ${item.email}`}
                            >
                              {isResending ? (
                                <Spinner data-icon="inline-start" />
                              ) : (
                                <MailCheck data-icon="inline-start" />
                              )}
                              <span className="tabular-nums">{resendLabel}</span>
                            </Button>
                            <Button
                              variant="outline"
                              size="xs"
                              disabled={busy}
                              onClick={() => setCancelTarget(item)}
                              aria-label={`Batalkan verifikasi ${item.email}`}
                            >
                              <Trash2 data-icon="inline-start" className="text-destructive" />
                              <span>Batalkan</span>
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>
        <ScrollBar orientation="horizontal" className="px-4" />
      </ScrollArea>

      <AlertDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setCancelTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Batalkan Verifikasi Akun</AlertDialogTitle>
            <AlertDialogDescription>
              {cancelTarget
                ? `Permintaan verifikasi untuk ${cancelTarget.name} (${cancelTarget.email}) akan dihapus. Tautan yang sudah dikirim tidak lagi dapat digunakan.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy} className="px-4">
              Kembali
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy}
              className="px-4"
              onClick={() => void handleConfirmCancel()}
            >
              {busy && <Spinner data-icon="inline-start" />}
              <span>{busy ? "Membatalkan..." : "Batalkan Verifikasi"}</span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
