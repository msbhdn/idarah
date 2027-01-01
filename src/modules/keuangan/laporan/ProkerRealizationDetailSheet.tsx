import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatRupiah } from "@/lib/format";
import { WORK_PROGRAM_STATUS_LABELS } from "@/modules/kelembagaan/rules";
import type { ProkerRealizationRow } from "@/types/keuangan";

export function ProkerRealizationDetailSheet({
  row,
  onClose,
}: {
  row: ProkerRealizationRow | null;
  onClose: () => void;
}) {
  const barWidth =
    row === null || row.absorptionPct === null ? 0 : Math.min(Math.max(row.absorptionPct, 0), 100);

  return (
    <Sheet
      open={row !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-none data-[side=right]:md:max-w-lg">
        <SheetHeader className="border-b px-6 py-4 pr-12">
          <SheetTitle>Detail Realisasi Program Kerja</SheetTitle>
          <SheetDescription>{row ? row.title : ""}</SheetDescription>
          {row && (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Badge variant="outline">{WORK_PROGRAM_STATUS_LABELS[row.status]}</Badge>
              {row.isOverBudget && <Badge variant="destructive">Over-budget</Badge>}
            </div>
          )}
        </SheetHeader>

        {row && (
          <ScrollArea className="min-h-0 flex-1 overflow-hidden">
            <div className="px-6 py-6">
              <div className="flex flex-col gap-6 text-sm">
                <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2">
                  <div>
                    <div className="text-xs text-muted-foreground">Bidang</div>
                    <div className="mt-0.5 font-medium">{row.departmentName}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">Periode Kepengurusan</div>
                    <div className="mt-0.5 font-medium">{row.periodName}</div>
                  </div>
                </div>

                <div className="flex flex-col gap-3 rounded-xl border p-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <div className="text-xs text-muted-foreground">RAB</div>
                      <div className="mt-0.5 font-semibold tabular-nums">
                        {formatRupiah(row.budgetAmount)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Realisasi Pengeluaran</div>
                      <div
                        className={`mt-0.5 font-semibold tabular-nums ${row.isOverBudget ? "text-destructive" : ""}`}
                      >
                        {formatRupiah(row.realizedExpense)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Penerimaan Tertaut</div>
                      <div className="mt-0.5 font-semibold tabular-nums">
                        {formatRupiah(row.linkedIncome)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Sisa RAB</div>
                      <div
                        className={`mt-0.5 font-semibold tabular-nums ${row.remainingBudget < 0 ? "text-destructive" : ""}`}
                      >
                        {formatRupiah(row.remainingBudget)}
                      </div>
                    </div>
                  </div>

                  <div className="border-t pt-3">
                    <div className="text-xs text-muted-foreground">Serapan</div>
                    {row.absorptionPct === null ? (
                      <div className="mt-0.5 text-sm text-muted-foreground">-</div>
                    ) : (
                      <div className="mt-1.5 flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className={`h-full transition-all ${row.isOverBudget ? "bg-destructive" : "bg-primary"}`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                        <span
                          className={`text-xs font-medium tabular-nums ${row.isOverBudget ? "text-destructive" : ""}`}
                        >
                          {row.absorptionPct}%
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </ScrollArea>
        )}
      </SheetContent>
    </Sheet>
  );
}
