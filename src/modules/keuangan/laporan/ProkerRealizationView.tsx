import { HeadingSmall } from "@/components/heading-small";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatNumber, formatRupiah } from "@/lib/format";
import { WORK_PROGRAM_STATUS_LABELS } from "@/modules/kelembagaan/rules";
import type { ProkerRealizationReportData } from "@/types/keuangan";

export function ProkerRealizationView({
  report,
  isDepartmentScoped,
}: {
  report: ProkerRealizationReportData;
  isDepartmentScoped: boolean;
}) {
  const overallAbsorptionPct =
    report.totalBudget > 0
      ? Math.round((report.totalRealizedExpense / report.totalBudget) * 100)
      : null;
  const remainingBudget = report.totalBudget - report.totalRealizedExpense;
  const isOverBudget = report.totalBudget > 0 && report.totalRealizedExpense > report.totalBudget;

  return (
    <div className="flex flex-col gap-6">
      {isDepartmentScoped && (
        <Alert>
          Tampilan terbatas untuk Koordinator Bidang: hanya realisasi Program Kerja bidang Anda yang
          ditampilkan.
        </Alert>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>Total RAB</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {formatRupiah(report.totalBudget)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-2 border-t pt-3 text-xs">
              <span className="text-muted-foreground">Sisa RAB</span>
              <span
                className={`text-sm font-semibold tabular-nums ${remainingBudget < 0 ? "text-destructive" : ""}`}
              >
                {formatRupiah(remainingBudget)}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>
              Total Realisasi{overallAbsorptionPct !== null ? ` (${overallAbsorptionPct}%)` : ""}
            </CardDescription>
            <CardTitle className={`text-xl tabular-nums ${isOverBudget ? "text-destructive" : ""}`}>
              {formatRupiah(report.totalRealizedExpense)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-2 border-t pt-3 text-xs">
              <span className="text-muted-foreground">Penerimaan Tertaut</span>
              <span className="text-sm font-semibold tabular-nums">
                {formatRupiah(report.totalLinkedIncome)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <section className="flex flex-col gap-4">
        <HeadingSmall title="Realisasi Anggaran Program Kerja" description={report.periodLabel} />
        <ScrollArea className="w-full rounded-xl border shadow-xs">
          <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
            {report.rows.length === 0 ? (
              <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
                <p className="text-sm">Belum ada program kerja aktif.</p>
                <p className="text-xs text-muted-foreground">
                  Ubah filter periode kepengurusan atau tambahkan program kerja untuk melihat
                  realisasi anggaran.
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Program Kerja</TableHead>
                    <TableHead>Bidang</TableHead>
                    <TableHead>Periode</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">RAB (Rp)</TableHead>
                    <TableHead className="text-right">Realisasi (Rp)</TableHead>
                    <TableHead className="text-right">Penerimaan Tertaut (Rp)</TableHead>
                    <TableHead className="text-right">Sisa RAB (Rp)</TableHead>
                    <TableHead className="min-w-36">Serapan</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.rows.map((row) => {
                    const barWidth =
                      row.absorptionPct === null
                        ? 0
                        : Math.min(Math.max(row.absorptionPct, 0), 100);
                    return (
                      <TableRow key={row.workProgramId}>
                        <TableCell className="max-w-xs font-medium whitespace-normal">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>{row.title}</span>
                            {row.isOverBudget && <Badge variant="destructive">Over-budget</Badge>}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-44 whitespace-normal">
                          {row.departmentName}
                        </TableCell>
                        <TableCell className="max-w-44 whitespace-normal">
                          {row.periodName}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{WORK_PROGRAM_STATUS_LABELS[row.status]}</Badge>
                        </TableCell>
                        <TableCell className="text-right tabular-nums whitespace-nowrap">
                          {formatNumber(row.budgetAmount)}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                          {formatNumber(row.realizedExpense)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums whitespace-nowrap">
                          {formatNumber(row.linkedIncome)}
                        </TableCell>
                        <TableCell
                          className={`text-right tabular-nums whitespace-nowrap ${row.remainingBudget < 0 ? "text-destructive font-medium" : ""}`}
                        >
                          {formatNumber(row.remainingBudget)}
                        </TableCell>
                        <TableCell>
                          {row.absorptionPct === null ? (
                            <span className="text-xs text-muted-foreground">-</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <div className="h-2 w-20 overflow-hidden rounded-full bg-muted">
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
    </div>
  );
}
