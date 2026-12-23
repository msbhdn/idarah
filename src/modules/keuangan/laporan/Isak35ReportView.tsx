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
import type { Isak35ReportData, Isak35ReportGroup } from "@/types/keuangan";
import { FUND_RESTRICTION_LABELS } from "../rules";

function Isak35GroupCard({
  title,
  description,
  group,
}: {
  title: string;
  description: string;
  group: Isak35ReportGroup;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <Badge variant="outline" className="tabular-nums">
            Subtotal Akhir: {formatRupiah(group.closingBalance)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        {group.rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada pos dana pada kategori ini.</p>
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
              {group.rows.map((row) => (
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
                  {formatRupiah(group.openingBalance)}
                </TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  {formatRupiah(group.inflows)}
                </TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  {formatRupiah(group.outflows)}
                </TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  {formatRupiah(group.transferNet)}
                </TableCell>
                <TableCell
                  className={`text-right tabular-nums whitespace-nowrap ${group.closingBalance < 0 ? "text-destructive" : ""}`}
                >
                  {formatRupiah(group.closingBalance)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export function Isak35ReportView({ report }: { report: Isak35ReportData }) {
  const grandTotalInflows = report.unrestricted.inflows + report.restricted.inflows;
  const grandTotalOutflows = report.unrestricted.outflows + report.restricted.outflows;
  const grandTotalTransferNet = report.unrestricted.transferNet + report.restricted.transferNet;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Grand Total Saldo Awal</CardDescription>
            <CardTitle
              className={`text-xl tabular-nums ${report.grandTotalOpening < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(report.grandTotalOpening)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{FUND_RESTRICTION_LABELS.UNRESTRICTED}</CardDescription>
            <CardTitle
              className={`text-xl tabular-nums ${report.unrestricted.closingBalance < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(report.unrestricted.closingBalance)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{FUND_RESTRICTION_LABELS.RESTRICTED}</CardDescription>
            <CardTitle
              className={`text-xl tabular-nums ${report.restricted.closingBalance < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(report.restricted.closingBalance)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Grand Total Saldo Akhir</CardDescription>
            <CardTitle
              className={`text-xl tabular-nums ${report.grandTotalClosing < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(report.grandTotalClosing)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Isak35GroupCard
        title={FUND_RESTRICTION_LABELS.UNRESTRICTED}
        description="Aset neto tanpa pembatasan dari pemberi dana (operasional umum masjid)."
        group={report.unrestricted}
      />

      <Isak35GroupCard
        title={FUND_RESTRICTION_LABELS.RESTRICTED}
        description="Aset neto dengan pembatasan peruntukan (misalnya zakat, wakaf, pembangunan, atau sosial khusus)."
        group={report.restricted}
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Grand Total Gabungan</CardTitle>
          <CardDescription>
            Periode {formatDate(report.fromDate)} - {formatDate(report.toDate)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Keterangan</TableHead>
                <TableHead className="text-right">Saldo Awal</TableHead>
                <TableHead className="text-right">Pemasukan</TableHead>
                <TableHead className="text-right">Pengeluaran</TableHead>
                <TableHead className="text-right">Transfer Bersih</TableHead>
                <TableHead className="text-right">Saldo Akhir</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow className="font-semibold">
                <TableCell>Grand Total</TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  {formatRupiah(report.grandTotalOpening)}
                </TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  {formatRupiah(grandTotalInflows)}
                </TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  {formatRupiah(grandTotalOutflows)}
                </TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  {formatRupiah(grandTotalTransferNet)}
                </TableCell>
                <TableCell
                  className={`text-right tabular-nums whitespace-nowrap ${report.grandTotalClosing < 0 ? "text-destructive" : ""}`}
                >
                  {formatRupiah(report.grandTotalClosing)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>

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
    </div>
  );
}
