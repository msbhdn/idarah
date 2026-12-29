import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { formatDate, formatRupiah } from "@/lib/format";
import type { PeriodLockItem } from "@/types/keuangan";
import {
  ACCOUNT_TYPE_LABELS,
  FUND_RESTRICTION_LABELS,
  MONTH_LABELS,
  PERIOD_LOCK_STATUS_LABELS,
} from "../rules";

export function PeriodSnapshotDialog({
  lock,
  onClose,
}: {
  lock: PeriodLockItem | null;
  onClose: () => void;
}) {
  const snapshot = lock?.summarySnapshot;
  const unrestrictedFunds =
    snapshot?.funds.filter((f) => f.restrictionType === "UNRESTRICTED") ?? [];
  const restrictedFunds = snapshot?.funds.filter((f) => f.restrictionType === "RESTRICTED") ?? [];

  return (
    <Dialog
      open={lock !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            Snapshot Tutup Buku {lock ? `${MONTH_LABELS[lock.month]} ${lock.year}` : ""}
          </DialogTitle>
          <DialogDescription>
            {lock
              ? `Dikunci oleh ${lock.lockedByName ?? "-"} pada ${formatDate(lock.lockedAt)}.`
              : ""}
          </DialogDescription>
        </DialogHeader>

        {lock && snapshot && (
          <div className="flex flex-col gap-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={lock.status === "LOCKED" ? "default" : "secondary"}>
                {PERIOD_LOCK_STATUS_LABELS[lock.status]}
              </Badge>
              <Badge variant="outline">Total {snapshot.verification.totalPosted} tx posted</Badge>
              <Badge variant="outline">{snapshot.verification.verified} terverifikasi</Badge>
              {snapshot.verification.unverified > 0 && (
                <Badge variant="secondary">
                  {snapshot.verification.unverified} belum diverifikasi
                </Badge>
              )}
              {snapshot.verification.needsClarification > 0 && (
                <Badge variant="destructive">
                  {snapshot.verification.needsClarification} perlu klarifikasi
                </Badge>
              )}
            </div>

            <div className="grid gap-2 rounded-lg border p-3 sm:grid-cols-3">
              <div>
                <div className="text-xs text-muted-foreground">Total Saldo Akhir</div>
                <div className="font-semibold tabular-nums">
                  {formatRupiah(snapshot.totalBalance)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Pemasukan Bulan Ini</div>
                <div className="font-semibold tabular-nums">
                  {formatRupiah(snapshot.monthlyIncome)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Pengeluaran Bulan Ini</div>
                <div className="font-semibold tabular-nums">
                  {formatRupiah(snapshot.monthlyExpense)}
                </div>
              </div>
            </div>

            <div>
              <h4 className="mb-2 font-medium">Saldo Per Akun Kas / Bank</h4>
              <div className="divide-y rounded-lg border">
                {snapshot.accounts.map((acc) => (
                  <div key={acc.id} className="flex items-center justify-between px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span>{acc.name}</span>
                      <Badge variant="outline">{ACCOUNT_TYPE_LABELS[acc.accountType]}</Badge>
                    </div>
                    <span
                      className={`font-medium tabular-nums ${
                        acc.balance < 0 ? "text-destructive" : ""
                      }`}
                    >
                      {formatRupiah(acc.balance)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <h4 className="mb-2 font-medium">{FUND_RESTRICTION_LABELS.UNRESTRICTED}</h4>
                <div className="divide-y rounded-lg border">
                  {unrestrictedFunds.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-muted-foreground">Tidak ada pos</div>
                  ) : (
                    unrestrictedFunds.map((f) => (
                      <div key={f.id} className="flex items-center justify-between px-3 py-2">
                        <span>{f.name}</span>
                        <span
                          className={`font-medium tabular-nums ${
                            f.balance < 0 ? "text-destructive" : ""
                          }`}
                        >
                          {formatRupiah(f.balance)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
              <div>
                <h4 className="mb-2 font-medium">{FUND_RESTRICTION_LABELS.RESTRICTED}</h4>
                <div className="divide-y rounded-lg border">
                  {restrictedFunds.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-muted-foreground">Tidak ada pos</div>
                  ) : (
                    restrictedFunds.map((f) => (
                      <div key={f.id} className="flex items-center justify-between px-3 py-2">
                        <span>{f.name}</span>
                        <span
                          className={`font-medium tabular-nums ${
                            f.balance < 0 ? "text-destructive" : ""
                          }`}
                        >
                          {formatRupiah(f.balance)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {lock.status === "UNLOCKED" && (
              <>
                <Separator />
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs">
                  <div className="font-medium text-destructive">Riwayat Pembukaan Kunci</div>
                  <div className="mt-1 text-muted-foreground">
                    Dibuka oleh {lock.unlockedByName ?? "-"} pada {formatDate(lock.unlockedAt)}.
                  </div>
                  <div className="mt-0.5">Alasan: {lock.unlockReason || "-"}</div>
                </div>
              </>
            )}

            <div className="flex justify-end">
              <Button variant="outline" onClick={onClose}>
                Tutup
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
