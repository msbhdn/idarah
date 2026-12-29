import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatRupiah } from "@/lib/format";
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

  return (
    <div className="flex flex-col gap-4">
      {isDepartmentScoped && (
        <Alert>
          Tampilan terbatas untuk Koordinator Bidang: hanya realisasi Program Kerja bidang Anda yang
          ditampilkan.
        </Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total RAB</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {formatRupiah(report.totalBudget)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>
              Total Realisasi{overallAbsorptionPct !== null ? ` (${overallAbsorptionPct}%)` : ""}
            </CardDescription>
            <CardTitle
              className={`text-xl tabular-nums ${report.totalBudget > 0 && report.totalRealizedExpense > report.totalBudget ? "text-destructive" : ""}`}
            >
              {formatRupiah(report.totalRealizedExpense)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pemasukan Tertaut</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {formatRupiah(report.totalLinkedIncome)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Realisasi Anggaran Program Kerja</CardTitle>
          <CardDescription>{report.periodLabel}</CardDescription>
        </CardHeader>
        <CardContent>
          {report.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada program kerja aktif untuk filter ini.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Program Kerja</TableHead>
                  <TableHead>Bidang</TableHead>
                  <TableHead>Periode</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">RAB</TableHead>
                  <TableHead className="text-right">Realisasi</TableHead>
                  <TableHead className="text-right">Pemasukan Tertaut</TableHead>
                  <TableHead className="text-right">Sisa RAB</TableHead>
                  <TableHead className="min-w-36">Serapan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.rows.map((row) => {
                  const barWidth =
                    row.absorptionPct === null ? 0 : Math.min(Math.max(row.absorptionPct, 0), 100);
                  return (
                    <TableRow key={row.workProgramId}>
                      <TableCell className="font-medium">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{row.title}</span>
                          {row.isOverBudget && <Badge variant="destructive">Over-budget</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{row.departmentName}</TableCell>
                      <TableCell className="whitespace-nowrap">{row.periodName}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{WORK_PROGRAM_STATUS_LABELS[row.status]}</Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums whitespace-nowrap">
                        {formatRupiah(row.budgetAmount)}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                        {formatRupiah(row.realizedExpense)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums whitespace-nowrap">
                        {formatRupiah(row.linkedIncome)}
                      </TableCell>
                      <TableCell
                        className={`text-right tabular-nums whitespace-nowrap ${row.remainingBudget < 0 ? "text-destructive font-medium" : ""}`}
                      >
                        {formatRupiah(row.remainingBudget)}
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
        </CardContent>
      </Card>
    </div>
  );
}
