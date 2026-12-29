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
import { formatDate, formatRupiah } from "@/lib/format";
import type { FridayReportData, FundPeriodRow, ReportVerificationSummary } from "@/types/keuangan";
import { FUND_RESTRICTION_LABELS, TX_TYPE_LABELS, VERIFICATION_STATUS_LABELS } from "../rules";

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
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">{title}</CardTitle>
          <Badge variant="outline" className="tabular-nums">
            Saldo Akhir: {formatRupiah(subtotalClosing)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada pos dana pada kelompok ini.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pos Dana</TableHead>
                <TableHead className="text-right">Saldo Awal</TableHead>
                <TableHead className="text-right">Pemasukan</TableHead>
                <TableHead className="text-right">Pengeluaran</TableHead>
                <TableHead className="text-right">Transfer Bersih</TableHead>
                <TableHead className="text-right">Saldo Akhir</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.fundId}>
                  <TableCell className="font-medium">{row.fundName}</TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {formatRupiah(row.openingBalance)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {formatRupiah(row.inflows)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {formatRupiah(row.outflows)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {formatRupiah(row.transferNet)}
                  </TableCell>
                  <TableCell
                    className={`text-right font-medium tabular-nums whitespace-nowrap ${row.closingBalance < 0 ? "text-destructive" : ""}`}
                  >
                    {formatRupiah(row.closingBalance)}
                  </TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-muted/40 font-semibold">
                <TableCell>Subtotal {title}</TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  {formatRupiah(subtotalOpening)}
                </TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  {formatRupiah(subtotalIn)}
                </TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  {formatRupiah(subtotalOut)}
                </TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  {formatRupiah(subtotalTransfer)}
                </TableCell>
                <TableCell
                  className={`text-right tabular-nums whitespace-nowrap ${subtotalClosing < 0 ? "text-destructive" : ""}`}
                >
                  {formatRupiah(subtotalClosing)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export function FridayReportView({
  report,
  isSummaryOnly,
}: {
  report: FridayReportData;
  isSummaryOnly: boolean;
}) {
  const unrestrictedRows = report.funds.filter((f) => f.restrictionType === "UNRESTRICTED");
  const restrictedRows = report.funds.filter((f) => f.restrictionType === "RESTRICTED");

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Saldo Awal Pekan</CardDescription>
            <CardTitle
              className={`text-xl tabular-nums ${report.openingBalance < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(report.openingBalance)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pemasukan</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {formatRupiah(report.totalIncome)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pengeluaran</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {formatRupiah(report.totalExpense)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Saldo Akhir Pekan</CardDescription>
            <CardTitle
              className={`text-xl tabular-nums ${report.closingBalance < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(report.closingBalance)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Status Verifikasi ({formatDate(report.fromDate)} - {formatDate(report.toDate)})
          </CardTitle>
          <CardDescription>Edisi Jumat: {formatDate(report.fridayDate)}</CardDescription>
        </CardHeader>
        <CardContent>
          <VerificationBadges
            verification={report.verification}
            totalTransferCount={report.totalTransferCount}
          />
        </CardContent>
      </Card>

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
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Rincian Mutasi Pemasukan & Pengeluaran</CardTitle>
            <CardDescription>
              Daftar transaksi tercatat pada periode {formatDate(report.fromDate)} sampai{" "}
              {formatDate(report.toDate)} (mutasi transfer internal tidak ditampilkan sebagai
              pendapatan/beban).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {report.transactions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Tidak ada transaksi pemasukan atau pengeluaran pada periode ini.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>No. Tx</TableHead>
                    <TableHead>Jenis</TableHead>
                    <TableHead>Pos Dana</TableHead>
                    <TableHead>Kategori</TableHead>
                    <TableHead>Keterangan</TableHead>
                    <TableHead>Pihak / Donatur</TableHead>
                    <TableHead className="text-right">Nominal</TableHead>
                    <TableHead>Verifikasi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.transactions.map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell className="whitespace-nowrap">{formatDate(tx.txDate)}</TableCell>
                      <TableCell className="font-mono text-xs whitespace-nowrap">
                        {tx.txNumber}
                      </TableCell>
                      <TableCell>
                        <Badge variant={tx.type === "INCOME" ? "default" : "secondary"}>
                          {TX_TYPE_LABELS[tx.type]}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{tx.fundName}</TableCell>
                      <TableCell>{tx.categoryName ?? "-"}</TableCell>
                      <TableCell className="max-w-xs">{tx.description}</TableCell>
                      <TableCell>{tx.counterpartyName ?? "-"}</TableCell>
                      <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                        {formatRupiah(tx.amount)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            tx.verificationStatus === "VERIFIED"
                              ? "default"
                              : tx.verificationStatus === "NEEDS_CLARIFICATION"
                                ? "destructive"
                                : "outline"
                          }
                        >
                          {VERIFICATION_STATUS_LABELS[tx.verificationStatus]}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
