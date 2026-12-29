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
import type { PeriodicReportData } from "@/types/keuangan";
import { ACCOUNT_TYPE_LABELS, FUND_RESTRICTION_LABELS, TX_TYPE_LABELS } from "../rules";

export function PeriodicReportView({ report }: { report: PeriodicReportData }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Saldo Awal</CardDescription>
            <CardTitle
              className={`text-lg tabular-nums ${report.openingBalance < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(report.openingBalance)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pemasukan</CardDescription>
            <CardTitle className="text-lg tabular-nums">
              {formatRupiah(report.totalIncome)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pengeluaran</CardDescription>
            <CardTitle className="text-lg tabular-nums">
              {formatRupiah(report.totalExpense)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Perubahan Bersih</CardDescription>
            <CardTitle
              className={`text-lg tabular-nums ${report.netChange < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(report.netChange)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Saldo Akhir</CardDescription>
            <CardTitle
              className={`text-lg tabular-nums ${report.closingBalance < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(report.closingBalance)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{report.label}</CardTitle>
          <CardDescription>
            Periode {formatDate(report.fromDate)} - {formatDate(report.toDate)}
          </CardDescription>
        </CardHeader>
        <CardContent>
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
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ringkasan Per Akun</CardTitle>
        </CardHeader>
        <CardContent>
          {report.accounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada akun kas terdaftar.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Akun</TableHead>
                  <TableHead>Jenis</TableHead>
                  <TableHead className="text-right">Saldo Awal</TableHead>
                  <TableHead className="text-right">Pemasukan</TableHead>
                  <TableHead className="text-right">Pengeluaran</TableHead>
                  <TableHead className="text-right">Transfer Bersih</TableHead>
                  <TableHead className="text-right">Saldo Akhir</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.accounts.map((row) => (
                  <TableRow key={row.accountId}>
                    <TableCell className="font-medium">{row.accountName}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{ACCOUNT_TYPE_LABELS[row.accountType]}</Badge>
                    </TableCell>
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
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ringkasan Per Pos Dana</CardTitle>
        </CardHeader>
        <CardContent>
          {report.funds.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada pos dana terdaftar.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pos Dana</TableHead>
                  <TableHead>Klasifikasi</TableHead>
                  <TableHead className="text-right">Saldo Awal</TableHead>
                  <TableHead className="text-right">Pemasukan</TableHead>
                  <TableHead className="text-right">Pengeluaran</TableHead>
                  <TableHead className="text-right">Transfer Bersih</TableHead>
                  <TableHead className="text-right">Saldo Akhir</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.funds.map((row) => (
                  <TableRow key={row.fundId}>
                    <TableCell className="font-medium">{row.fundName}</TableCell>
                    <TableCell>
                      <Badge
                        variant={row.restrictionType === "RESTRICTED" ? "secondary" : "outline"}
                      >
                        {FUND_RESTRICTION_LABELS[row.restrictionType]}
                      </Badge>
                    </TableCell>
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
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ringkasan Per Kategori</CardTitle>
        </CardHeader>
        <CardContent>
          {report.categories.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Tidak ada transaksi pemasukan atau pengeluaran pada periode ini.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Jenis</TableHead>
                  <TableHead className="text-right">Jumlah Transaksi</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.categories.map((row) => (
                  <TableRow key={`${row.type}-${row.categoryId ?? "none"}-${row.categoryName}`}>
                    <TableCell className="font-medium">{row.categoryName}</TableCell>
                    <TableCell>
                      <Badge variant={row.type === "INCOME" ? "default" : "secondary"}>
                        {TX_TYPE_LABELS[row.type]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{row.count}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                      {formatRupiah(row.total)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
