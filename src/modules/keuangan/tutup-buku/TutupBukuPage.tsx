import { Eye, Lock, Unlock } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, formatRupiah } from "@/lib/format";
import type { MonthVerificationSummary, PeriodLockItem } from "@/types/keuangan";
import { isFutureMonth, MONTH_LABELS, PERIOD_LOCK_STATUS_LABELS } from "../rules";
import { ClosePeriodDialog } from "./ClosePeriodDialog";
import { PeriodSnapshotDialog } from "./PeriodSnapshotDialog";
import { UnlockPeriodDialog } from "./UnlockPeriodDialog";

function lockStatusLabel(status: MonthVerificationSummary["lockStatus"]): string {
  if (status === "OPEN") return "Terbuka";
  return PERIOD_LOCK_STATUS_LABELS[status];
}

function lockStatusVariant(
  status: MonthVerificationSummary["lockStatus"]
): "default" | "secondary" | "outline" {
  if (status === "LOCKED") return "default";
  if (status === "UNLOCKED") return "secondary";
  return "outline";
}

export function TutupBukuPage({
  slug,
  canClose,
  canUnlock,
  locks,
  monthSummaries,
}: {
  slug?: string;
  canClose: boolean;
  canUnlock: boolean;
  locks: PeriodLockItem[];
  monthSummaries: MonthVerificationSummary[];
}) {
  const [closeTarget, setCloseTarget] = useState<MonthVerificationSummary | null>(null);
  const [unlockTarget, setUnlockTarget] = useState<MonthVerificationSummary | null>(null);
  const [snapshotLock, setSnapshotLock] = useState<PeriodLockItem | null>(null);

  const lockByKey = new Map<string, PeriodLockItem>(locks.map((l) => [`${l.year}-${l.month}`, l]));
  const unlockedLocks = locks.filter((l) => l.status === "UNLOCKED");

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Tutup Buku Bulanan</CardTitle>
          <CardDescription>
            Kunci periode bulanan untuk mencegah perubahan/penambahan/void transaksi retroaktif.
            Pengawas tetap dapat memverifikasi transaksi pada bulan yang sudah terkunci.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Periode</TableHead>
                <TableHead className="text-right">Pemasukan</TableHead>
                <TableHead className="text-right">Pengeluaran</TableHead>
                <TableHead>Verifikasi Pengawas</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {monthSummaries.map((summary) => {
                const key = `${summary.year}-${summary.month}`;
                const lock = lockByKey.get(key) ?? null;
                const future = isFutureMonth(summary.year, summary.month);

                return (
                  <TableRow key={key}>
                    <TableCell className="font-medium whitespace-nowrap">
                      {MONTH_LABELS[summary.month]} {summary.year}
                    </TableCell>
                    <TableCell className="text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(summary.monthlyIncome)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(summary.monthlyExpense)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {summary.totalPosted === 0 ? (
                        <span className="text-muted-foreground">Belum ada transaksi</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          <Badge variant="outline">{summary.verified} verif</Badge>
                          {summary.unverified > 0 && (
                            <Badge variant="secondary">{summary.unverified} belum</Badge>
                          )}
                          {summary.needsClarification > 0 && (
                            <Badge variant="destructive">
                              {summary.needsClarification} klarifikasi
                            </Badge>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={lockStatusVariant(summary.lockStatus)}>
                        {lockStatusLabel(summary.lockStatus)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-1">
                        {lock && (
                          <Button variant="outline" size="sm" onClick={() => setSnapshotLock(lock)}>
                            <Eye data-icon="inline-start" />
                            <span>Lihat Snapshot</span>
                          </Button>
                        )}
                        {canClose && summary.lockStatus !== "LOCKED" && !future && (
                          <Button size="sm" onClick={() => setCloseTarget(summary)}>
                            <Lock data-icon="inline-start" />
                            <span>Tutup Buku</span>
                          </Button>
                        )}
                        {canUnlock && summary.lockStatus === "LOCKED" && (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => setUnlockTarget(summary)}
                          >
                            <Unlock data-icon="inline-start" />
                            <span>Buka Kembali</span>
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {unlockedLocks.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Riwayat Buka Kunci Periode</CardTitle>
            <CardDescription>
              Catatan audit periode yang pernah dibuka kembali setelah tutup buku.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Periode</TableHead>
                  <TableHead>Dibuka Oleh</TableHead>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Alasan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {unlockedLocks.map((lock) => (
                  <TableRow key={lock.id}>
                    <TableCell className="font-medium whitespace-nowrap">
                      {MONTH_LABELS[lock.month]} {lock.year}
                    </TableCell>
                    <TableCell>{lock.unlockedByName ?? "-"}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatDate(lock.unlockedAt)}
                    </TableCell>
                    <TableCell className="whitespace-normal">{lock.unlockReason || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <ClosePeriodDialog target={closeTarget} slug={slug} onClose={() => setCloseTarget(null)} />
      <UnlockPeriodDialog target={unlockTarget} slug={slug} onClose={() => setUnlockTarget(null)} />
      <PeriodSnapshotDialog lock={snapshotLock} onClose={() => setSnapshotLock(null)} />
    </div>
  );
}
