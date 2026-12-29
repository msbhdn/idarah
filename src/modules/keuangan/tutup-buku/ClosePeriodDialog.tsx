import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { useServerAction } from "@/hooks/use-server-action";
import { formatRupiah } from "@/lib/format";
import type { MonthVerificationSummary } from "@/types/keuangan";
import { MONTH_LABELS } from "../rules";
import { closeFinancialPeriodFn } from "../server";

export function ClosePeriodDialog({
  target,
  slug,
  onClose,
}: {
  target: MonthVerificationSummary | null;
  slug?: string;
  onClose: () => void;
}) {
  const { busy, run } = useServerAction();
  const net = target ? target.monthlyIncome - target.monthlyExpense : 0;
  const hasUnverified = target ? target.unverified > 0 || target.needsClarification > 0 : false;

  async function handleConfirm() {
    if (!target) return;

    const res = await run(
      () =>
        closeFinancialPeriodFn({
          data: { slug, year: target.year, month: target.month },
        }),
      { fallbackError: "Gagal melakukan tutup buku." }
    );

    if (res.ok) {
      toast.add({
        type: "success",
        title: "Periode berhasil ditutup",
        description: `Periode ${MONTH_LABELS[target.month]} ${target.year} telah dikunci dan snapshot saldo disimpan.`,
      });
      onClose();
      return;
    }

    toast.add({
      type: "error",
      title: "Gagal menutup buku",
      description: res.error,
    });
  }

  return (
    <AlertDialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Konfirmasi Tutup Buku</AlertDialogTitle>
          <AlertDialogDescription>
            {target
              ? `Periode ${MONTH_LABELS[target.month]} ${target.year} akan dikunci dan snapshot saldo disimpan.`
              : ""}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {target && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 rounded-lg border p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Periode</span>
                <span className="font-medium">
                  {MONTH_LABELS[target.month]} {target.year}
                </span>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Penerimaan Kas Bulan Ini</span>
                <span className="font-medium tabular-nums">
                  {formatRupiah(target.monthlyIncome)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Pengeluaran Kas Bulan Ini</span>
                <span className="font-medium tabular-nums">
                  {formatRupiah(target.monthlyExpense)}
                </span>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <span className="font-medium">Surplus / (Defisit) Bersih</span>
                <span className={`font-semibold tabular-nums ${net < 0 ? "text-destructive" : ""}`}>
                  {formatRupiah(net)}
                </span>
              </div>
            </div>

            {hasUnverified && (
              <Alert variant="destructive">
                <AlertTriangle />
                <AlertTitle>Masih Ada Transaksi Belum Terverifikasi</AlertTitle>
                <AlertDescription>
                  Terdapat {target.unverified} transaksi Belum Diverifikasi dan{" "}
                  {target.needsClarification} transaksi Perlu Klarifikasi pada bulan ini. Setelah
                  dikunci, transaksi tidak dapat ditambah/diubah/di-void kecuali dibuka kembali oleh
                  Admin/Ketua. Pengawas tetap dapat memverifikasi transaksi.
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy} className="px-4">
            Batal
          </AlertDialogCancel>
          <AlertDialogAction disabled={busy} className="px-4" onClick={() => void handleConfirm()}>
            {busy && <Spinner data-icon="inline-start" />}
            <span>{busy ? "Memproses..." : "Ya, Tutup Buku"}</span>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
