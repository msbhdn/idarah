import { Eye, Lock, MoreHorizontal, Unlock } from "lucide-react";
import { useState } from "react";
import { HeadingSmall } from "@/components/heading-small";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, formatNumber } from "@/lib/format";
import type { MonthVerificationSummary, PeriodLockItem } from "@/types/keuangan";
import {
  getCurrentJakartaYearMonth,
  isFutureMonth,
  MONTH_LABELS,
  PERIOD_LOCK_STATUS_LABELS,
} from "../rules";
import { ClosePeriodDialog } from "./ClosePeriodDialog";
import { PeriodSnapshotDialog } from "./PeriodSnapshotDialog";
import { UnlockPeriodDialog } from "./UnlockPeriodDialog";

const ALL_YEARS = "ALL";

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
  const years = Array.from(new Set(monthSummaries.map((s) => s.year))).sort((a, b) => b - a);
  const currentYear = getCurrentJakartaYearMonth().year;
  const defaultYearFilter = years.includes(currentYear)
    ? String(currentYear)
    : years[0] !== undefined
      ? String(years[0])
      : ALL_YEARS;
  const [yearFilter, setYearFilter] = useState<string>(defaultYearFilter);
  const [closeTarget, setCloseTarget] = useState<MonthVerificationSummary | null>(null);
  const [unlockTarget, setUnlockTarget] = useState<MonthVerificationSummary | null>(null);
  const [snapshotLock, setSnapshotLock] = useState<PeriodLockItem | null>(null);

  const effectiveYearFilter =
    years.length <= 1
      ? ALL_YEARS
      : yearFilter === ALL_YEARS || years.includes(Number(yearFilter))
        ? yearFilter
        : defaultYearFilter;

  const yearItems: Record<string, string> = {
    [ALL_YEARS]: "Semua Tahun",
    ...Object.fromEntries(years.map((y) => [String(y), String(y)])),
  };

  const filteredSummaries =
    effectiveYearFilter === ALL_YEARS
      ? monthSummaries
      : monthSummaries.filter((s) => String(s.year) === effectiveYearFilter);

  const lockByKey = new Map<string, PeriodLockItem>(locks.map((l) => [`${l.year}-${l.month}`, l]));
  const unlockedLocks = locks.filter((l) => l.status === "UNLOCKED");

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <HeadingSmall
            title="Tutup Buku Bulanan"
            description="Kunci periode bulanan untuk mencegah perubahan/penambahan/void transaksi retroaktif. Pengawas tetap dapat memverifikasi transaksi pada bulan yang sudah terkunci."
          />
          {years.length > 1 && (
            <Select
              items={yearItems}
              value={effectiveYearFilter}
              onValueChange={(v) => {
                if (v) setYearFilter(v);
              }}
            >
              <SelectTrigger className="w-full md:w-44" aria-label="Filter tahun tutup buku">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_YEARS}>
                    <span className="max-w-full whitespace-normal">Semua Tahun</span>
                  </SelectItem>
                  {years.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      <span className="max-w-full whitespace-normal">{y}</span>
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          )}
        </div>

        <ScrollArea className="w-full rounded-xl border shadow-xs">
          <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
            {filteredSummaries.length === 0 ? (
              <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
                <p className="text-sm">Belum ada periode tutup buku.</p>
                <p className="text-xs text-muted-foreground">
                  Ringkasan bulanan akan tampil setelah data periode tersedia.
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-36">Periode</TableHead>
                    <TableHead className="min-w-32 text-right">Penerimaan (Rp)</TableHead>
                    <TableHead className="min-w-32 text-right">Pengeluaran (Rp)</TableHead>
                    <TableHead className="min-w-40">Verifikasi Pengawas</TableHead>
                    <TableHead className="w-24">Status</TableHead>
                    <TableHead className="w-32 text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSummaries.map((summary) => {
                    const key = `${summary.year}-${summary.month}`;
                    const lock = lockByKey.get(key) ?? null;
                    const future = isFutureMonth(summary.year, summary.month);
                    const showSnapshot = lock !== null;
                    const showClose = canClose && summary.lockStatus !== "LOCKED" && !future;
                    const showUnlock = canUnlock && summary.lockStatus === "LOCKED";
                    const actionCount =
                      Number(showSnapshot) + Number(showClose) + Number(showUnlock);

                    return (
                      <TableRow key={key}>
                        <TableCell className="font-medium whitespace-nowrap">
                          {MONTH_LABELS[summary.month]} {summary.year}
                        </TableCell>
                        <TableCell className="text-right tabular-nums whitespace-nowrap">
                          {formatNumber(summary.monthlyIncome)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums whitespace-nowrap">
                          {formatNumber(summary.monthlyExpense)}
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
                          {actionCount === 0 ? (
                            <span className="text-muted-foreground">-</span>
                          ) : actionCount === 1 ? (
                            showSnapshot ? (
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => setSnapshotLock(lock)}
                              >
                                <Eye data-icon="inline-start" />
                                <span>Lihat Snapshot</span>
                              </Button>
                            ) : showClose ? (
                              <Button size="xs" onClick={() => setCloseTarget(summary)}>
                                <Lock data-icon="inline-start" />
                                <span>Tutup Buku</span>
                              </Button>
                            ) : (
                              <Button
                                variant="destructive"
                                size="xs"
                                onClick={() => setUnlockTarget(summary)}
                              >
                                <Unlock data-icon="inline-start" />
                                <span>Buka Kembali</span>
                              </Button>
                            )
                          ) : (
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                render={
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Aksi untuk ${MONTH_LABELS[summary.month]} ${summary.year}`}
                                  />
                                }
                              >
                                <MoreHorizontal />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuGroup>
                                  {showSnapshot && (
                                    <DropdownMenuItem onClick={() => setSnapshotLock(lock)}>
                                      <Eye />
                                      <span>Lihat Snapshot</span>
                                    </DropdownMenuItem>
                                  )}
                                  {showClose && (
                                    <DropdownMenuItem onClick={() => setCloseTarget(summary)}>
                                      <Lock />
                                      <span>Tutup Buku</span>
                                    </DropdownMenuItem>
                                  )}
                                </DropdownMenuGroup>
                                {showUnlock && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuGroup>
                                      <DropdownMenuItem
                                        variant="destructive"
                                        onClick={() => setUnlockTarget(summary)}
                                      >
                                        <Unlock />
                                        <span>Buka Kembali</span>
                                      </DropdownMenuItem>
                                    </DropdownMenuGroup>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </div>
          <ScrollBar orientation="horizontal" className="px-4" />
        </ScrollArea>
      </section>

      {unlockedLocks.length > 0 && (
        <>
          <Separator />
          <section className="flex flex-col gap-6">
            <HeadingSmall
              title="Riwayat Buka Kunci Periode"
              description="Catatan audit periode yang pernah dibuka kembali setelah tutup buku."
            />
            <ScrollArea className="w-full rounded-xl border shadow-xs">
              <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-36">Periode</TableHead>
                      <TableHead className="min-w-40">Dibuka Oleh</TableHead>
                      <TableHead className="min-w-32">Waktu</TableHead>
                      <TableHead className="min-w-60">Alasan</TableHead>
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
                        <TableCell className="max-w-xs whitespace-normal">
                          {lock.unlockReason || "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <ScrollBar orientation="horizontal" className="px-4" />
            </ScrollArea>
          </section>
        </>
      )}

      <ClosePeriodDialog target={closeTarget} slug={slug} onClose={() => setCloseTarget(null)} />
      <UnlockPeriodDialog target={unlockTarget} slug={slug} onClose={() => setUnlockTarget(null)} />
      <PeriodSnapshotDialog lock={snapshotLock} onClose={() => setSnapshotLock(null)} />
    </div>
  );
}
