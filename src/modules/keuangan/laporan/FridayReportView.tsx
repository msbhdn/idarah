import { Eye } from "lucide-react";
import { useState } from "react";
import { HeadingSmall } from "@/components/heading-small";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { formatDate, formatNumber, formatRupiah } from "@/lib/format";
import type {
  FridayReportData,
  FridayReportLine,
  FundPeriodRow,
  ReportVerificationSummary,
} from "@/types/keuangan";
import { FUND_RESTRICTION_LABELS, TX_TYPE_LABELS, VERIFICATION_STATUS_LABELS } from "../rules";
import { txTypeVariant, verificationVariant } from "../transaksi/TransaksiTable";
import { FridayMutationDetailSheet } from "./FridayMutationDetailSheet";

function VerificationBadges({
  verification,
  totalTransferCount,
}: {
  verification: ReportVerificationSummary;
  totalTransferCount: number;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <Badge variant="outline">{verification.totalPosted} transaksi tercatat</Badge>
      <Badge variant="default">{verification.verified} terverifikasi</Badge>
      {verification.unverified > 0 && (
        <Badge variant="secondary">{verification.unverified} belum diverifikasi</Badge>
      )}
      {verification.needsClarification > 0 && (
        <Badge variant="destructive">{verification.needsClarification} perlu klarifikasi</Badge>
      )}
      {totalTransferCount > 0 && (
        <Badge variant="outline">{totalTransferCount} mutasi transfer internal</Badge>
      )}
    </div>
  );
}

function FundGroupTable({
  title,
  rows,
  subtotalClosing,
}: {
  title: string;
  rows: FundPeriodRow[];
  subtotalClosing: number;
}) {
  const subtotalOpening = rows.reduce((sum, r) => sum + r.openingBalance, 0);
  const subtotalIn = rows.reduce((sum, r) => sum + r.inflows, 0);
  const subtotalOut = rows.reduce((sum, r) => sum + r.outflows, 0);
  const subtotalTransfer = rows.reduce((sum, r) => sum + r.transferNet, 0);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <HeadingSmall title={title} />
        <Badge variant="outline" className="tabular-nums">
          Saldo Akhir: {formatRupiah(subtotalClosing)}
        </Badge>
      </div>
      <ScrollArea className="w-full rounded-xl border shadow-xs">
        <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
          {rows.length === 0 ? (
            <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
              <p className="text-sm">Belum ada pos dana.</p>
              <p className="text-xs text-muted-foreground">
                Belum ada pos dana pada kelompok {title.toLowerCase()}.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pos Dana</TableHead>
                  <TableHead className="text-right">Saldo Awal (Rp)</TableHead>
                  <TableHead className="text-right">Penerimaan (Rp)</TableHead>
                  <TableHead className="text-right">Pengeluaran (Rp)</TableHead>
                  <TableHead className="text-right">Transfer Bersih (Rp)</TableHead>
                  <TableHead className="text-right">Saldo Akhir (Rp)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.fundId}>
                    <TableCell className="max-w-xs font-medium whitespace-normal">
                      {row.fundName}
                    </TableCell>
                    <TableCell className="text-right tabular-nums whitespace-nowrap">
                      {formatNumber(row.openingBalance)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums whitespace-nowrap">
                      {formatNumber(row.inflows)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums whitespace-nowrap">
                      {formatNumber(row.outflows)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums whitespace-nowrap">
                      {formatNumber(row.transferNet)}
                    </TableCell>
                    <TableCell
                      className={`text-right font-medium tabular-nums whitespace-nowrap ${row.closingBalance < 0 ? "text-destructive" : ""}`}
                    >
                      {formatNumber(row.closingBalance)}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="bg-muted/40 font-semibold">
                  <TableCell>Subtotal {title}</TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {formatNumber(subtotalOpening)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {formatNumber(subtotalIn)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {formatNumber(subtotalOut)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {formatNumber(subtotalTransfer)}
                  </TableCell>
                  <TableCell
                    className={`text-right tabular-nums whitespace-nowrap ${subtotalClosing < 0 ? "text-destructive" : ""}`}
                  >
                    {formatNumber(subtotalClosing)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          )}
        </div>
        <ScrollBar orientation="horizontal" className="px-4" />
      </ScrollArea>
    </section>
  );
}

export function FridayReportView({
  report,
  isSummaryOnly,
}: {
  report: FridayReportData;
  isSummaryOnly: boolean;
}) {
  const [detailLine, setDetailLine] = useState<FridayReportLine | null>(null);
  const unrestrictedRows = report.funds.filter((f) => f.restrictionType === "UNRESTRICTED");
  const restrictedRows = report.funds.filter((f) => f.restrictionType === "RESTRICTED");
  const netChange = report.totalIncome - report.totalExpense;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>Saldo Akhir Pekan</CardDescription>
            <CardTitle
              className={`text-xl tabular-nums ${report.closingBalance < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(report.closingBalance)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-2 border-t pt-3 text-xs">
              <span className="text-muted-foreground">Saldo Awal Pekan</span>
              <span
                className={`text-sm font-semibold tabular-nums ${report.openingBalance < 0 ? "text-destructive" : ""}`}
              >
                {formatRupiah(report.openingBalance)}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Perubahan Bersih Pekan</CardDescription>
            <CardTitle
              className={`text-xl tabular-nums ${netChange < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(netChange)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2 border-t pt-3 text-xs">
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Penerimaan Kas</span>
                <span className="text-sm font-semibold tabular-nums">
                  {formatRupiah(report.totalIncome)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Pengeluaran Kas</span>
                <span className="text-sm font-semibold tabular-nums">
                  {formatRupiah(report.totalExpense)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium">
            Status Verifikasi ({formatDate(report.fromDate)} - {formatDate(report.toDate)})
          </p>
          <p className="text-xs text-muted-foreground">
            Edisi Jumat: {formatDate(report.fridayDate)}
          </p>
        </div>
        <VerificationBadges
          verification={report.verification}
          totalTransferCount={report.totalTransferCount}
        />
      </div>

      <FundGroupTable
        title={FUND_RESTRICTION_LABELS.UNRESTRICTED}
        rows={unrestrictedRows}
        subtotalClosing={report.unrestrictedClosing}
      />

      <FundGroupTable
        title={FUND_RESTRICTION_LABELS.RESTRICTED}
        rows={restrictedRows}
        subtotalClosing={report.restrictedClosing}
      />

      {isSummaryOnly ? (
        <Alert>
          Mode ringkasan untuk Sekretaris: rincian baris transaksi dan nama donatur tidak
          ditampilkan. Hubungi Bendahara atau Ketua jika memerlukan daftar mutasi rinci.
        </Alert>
      ) : (
        <section className="flex flex-col gap-4">
          <HeadingSmall
            title="Rincian Mutasi Penerimaan & Pengeluaran Kas"
            description={`Daftar transaksi tercatat pada periode ${formatDate(report.fromDate)} sampai ${formatDate(report.toDate)} (mutasi transfer internal tidak ditampilkan sebagai pendapatan/beban).`}
          />
          <ScrollArea className="w-full rounded-xl border shadow-xs">
            <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
              {report.transactions.length === 0 ? (
                <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
                  <p className="text-sm">Tidak ada mutasi pada periode ini.</p>
                  <p className="text-xs text-muted-foreground">
                    Tidak ada transaksi penerimaan kas atau pengeluaran kas yang tercatat pada
                    rentang tanggal ini.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tanggal</TableHead>
                      <TableHead className="min-w-64">Jenis &amp; Keterangan</TableHead>
                      <TableHead className="text-right">Nominal (Rp)</TableHead>
                      <TableHead>Verifikasi</TableHead>
                      <TableHead className="w-24 text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.transactions.map((tx) => (
                      <TableRow key={tx.id}>
                        <TableCell className="whitespace-nowrap">{formatDate(tx.txDate)}</TableCell>
                        <TableCell className="max-w-md whitespace-normal">
                          <div className="mb-1 flex flex-wrap items-center gap-1.5">
                            <Badge variant={txTypeVariant(tx.type)}>
                              {TX_TYPE_LABELS[tx.type]}
                            </Badge>
                          </div>
                          <div className="line-clamp-2 text-sm">{tx.description}</div>
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                          {formatNumber(tx.amount)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge variant={verificationVariant(tx.verificationStatus)}>
                            {VERIFICATION_STATUS_LABELS[tx.verificationStatus]}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => setDetailLine(tx)}
                            aria-label={`Lihat detail ${tx.txNumber}`}
                          >
                            <Eye data-icon="inline-start" />
                            <span>Detail</span>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
            <ScrollBar orientation="horizontal" className="px-4" />
          </ScrollArea>
        </section>
      )}

      <FridayMutationDetailSheet line={detailLine} onClose={() => setDetailLine(null)} />
    </div>
  );
}
