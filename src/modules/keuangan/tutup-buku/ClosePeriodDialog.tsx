import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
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
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Konfirmasi Tutup Buku</DialogTitle>
          <DialogDescription>
            {target
              ? `Periode ${MONTH_LABELS[target.month]} ${target.year} akan dikunci dan snapshot saldo disimpan.`
              : ""}
          </DialogDescription>
        </DialogHeader>
        {target && (
          <ClosePeriodBody
            key={`${target.year}-${target.month}`}
            target={target}
            slug={slug}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ClosePeriodBody({
  target,
  slug,
  onClose,
}: {
  target: MonthVerificationSummary;
  slug?: string;
  onClose: () => void;
}) {
  const { busy, error, run } = useServerAction();
  const net = target.monthlyIncome - target.monthlyExpense;
  const hasUnverified = target.unverified > 0 || target.needsClarification > 0;

  async function handleConfirm() {
    const res = await run(
      () =>
        closeFinancialPeriodFn({
          data: { slug, year: target.year, month: target.month },
        }),
      { fallbackError: "Gagal melakukan tutup buku." }
    );
    if (res.ok) onClose();
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <Alert variant="destructive">{error}</Alert>}

      <div className="flex flex-col gap-2 rounded-lg border p-3 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Periode</span>
          <span className="font-medium">
            {MONTH_LABELS[target.month]} {target.year}
          </span>
        </div>
        <Separator />
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Pemasukan Bulan Ini</span>
          <span className="font-medium tabular-nums">{formatRupiah(target.monthlyIncome)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Pengeluaran Bulan Ini</span>
          <span className="font-medium tabular-nums">{formatRupiah(target.monthlyExpense)}</span>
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
            {target.needsClarification} transaksi Perlu Klarifikasi pada bulan ini. Setelah dikunci,
            transaksi tidak dapat ditambah/diubah/di-void kecuali dibuka kembali oleh Admin/Ketua.
            Pengawas tetap dapat memverifikasi transaksi.
          </AlertDescription>
        </Alert>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="button" disabled={busy} onClick={() => void handleConfirm()}>
          {busy ? "Mengunci..." : "Kunci & Tutup Buku"}
        </Button>
      </div>
    </div>
  );
}
