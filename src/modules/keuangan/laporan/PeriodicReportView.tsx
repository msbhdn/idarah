import { HeadingSmall } from "@/components/heading-small";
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
import { formatDate, formatNumber, formatRupiah } from "@/lib/format";
import type { PeriodicReportData } from "@/types/keuangan";
import { ACCOUNT_TYPE_LABELS, FUND_RESTRICTION_LABELS, TX_TYPE_LABELS } from "../rules";

export function PeriodicReportView({ report }: { report: PeriodicReportData }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>Saldo Akhir</CardDescription>
            <CardTitle
              className={`text-xl tabular-nums ${report.closingBalance < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(report.closingBalance)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-2 border-t pt-3 text-xs">
              <span className="text-muted-foreground">Saldo Awal</span>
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
            <CardDescription>Perubahan Bersih</CardDescription>
            <CardTitle
              className={`text-xl tabular-nums ${report.netChange < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(report.netChange)}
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
          <p className="text-sm font-medium">{report.label}</p>
          <p className="text-xs text-muted-foreground">
            Periode {formatDate(report.fromDate)} - {formatDate(report.toDate)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge variant="outline">{report.verification.totalPosted} transaksi tercatat</Badge>
          <Badge variant="default">{report.verification.verified} terverifikasi</Badge>
          {report.verification.unverified > 0 && (
            <Badge variant="secondary">{report.verification.unverified} belum diverifikasi</Badge>
          )}
          {report.verification.needsClarification > 0 && (
            <Badge variant="destructive">
              {report.verification.needsClarification} perlu klarifikasi
            </Badge>
          )}
        </div>
      </div>

      <section className="flex flex-col gap-4">
        <HeadingSmall title="Ringkasan Per Akun" />
        <ScrollArea className="w-full rounded-xl border shadow-xs">
          <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
            {report.accounts.length === 0 ? (
              <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
                <p className="text-sm">Belum ada akun kas terdaftar.</p>
                <p className="text-xs text-muted-foreground">
                  Tambahkan akun kas pada menu Akun Kas untuk melihat ringkasan saldo per akun.
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Akun</TableHead>
                    <TableHead>Jenis</TableHead>
                    <TableHead className="text-right">Saldo Awal (Rp)</TableHead>
                    <TableHead className="text-right">Penerimaan (Rp)</TableHead>
                    <TableHead className="text-right">Pengeluaran (Rp)</TableHead>
                    <TableHead className="text-right">Transfer Bersih (Rp)</TableHead>
                    <TableHead className="text-right">Saldo Akhir (Rp)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.accounts.map((row) => (
                    <TableRow key={row.accountId}>
                      <TableCell className="max-w-xs font-medium whitespace-normal">
                        {row.accountName}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{ACCOUNT_TYPE_LABELS[row.accountType]}</Badge>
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
                </TableBody>
              </Table>
            )}
          </div>
          <ScrollBar orientation="horizontal" className="px-4" />
        </ScrollArea>
      </section>

      <section className="flex flex-col gap-4">
        <HeadingSmall title="Ringkasan Per Pos Dana" />
        <ScrollArea className="w-full rounded-xl border shadow-xs">
          <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
            {report.funds.length === 0 ? (
              <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
                <p className="text-sm">Belum ada pos dana terdaftar.</p>
                <p className="text-xs text-muted-foreground">
                  Tambahkan pos dana pada menu Pos Dana &amp; Kategori untuk melihat ringkasan per
                  pos dana.
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Pos Dana</TableHead>
                    <TableHead>Klasifikasi</TableHead>
                    <TableHead className="text-right">Saldo Awal (Rp)</TableHead>
                    <TableHead className="text-right">Penerimaan (Rp)</TableHead>
                    <TableHead className="text-right">Pengeluaran (Rp)</TableHead>
                    <TableHead className="text-right">Transfer Bersih (Rp)</TableHead>
                    <TableHead className="text-right">Saldo Akhir (Rp)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.funds.map((row) => (
                    <TableRow key={row.fundId}>
                      <TableCell className="max-w-xs font-medium whitespace-normal">
                        {row.fundName}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={row.restrictionType === "RESTRICTED" ? "secondary" : "outline"}
                        >
                          {FUND_RESTRICTION_LABELS[row.restrictionType]}
                        </Badge>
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
                </TableBody>
              </Table>
            )}
          </div>
          <ScrollBar orientation="horizontal" className="px-4" />
        </ScrollArea>
      </section>

      <section className="flex flex-col gap-4">
        <HeadingSmall title="Ringkasan Per Kategori" />
        <ScrollArea className="w-full rounded-xl border shadow-xs">
          <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
            {report.categories.length === 0 ? (
              <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
                <p className="text-sm">Belum ada transaksi pada periode ini.</p>
                <p className="text-xs text-muted-foreground">
                  Tidak ada transaksi penerimaan kas atau pengeluaran kas yang dapat diringkas per
                  kategori.
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kategori</TableHead>
                    <TableHead>Jenis</TableHead>
                    <TableHead className="text-right">Jumlah Transaksi</TableHead>
                    <TableHead className="text-right">Total (Rp)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.categories.map((row) => (
                    <TableRow key={`${row.type}-${row.categoryId ?? "none"}-${row.categoryName}`}>
                      <TableCell className="max-w-xs font-medium whitespace-normal">
                        {row.categoryName}
                      </TableCell>
                      <TableCell>
                        <Badge variant={row.type === "INCOME" ? "default" : "secondary"}>
                          {TX_TYPE_LABELS[row.type]}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumber(row.count)}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                        {formatNumber(row.total)}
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
    </div>
  );
}
