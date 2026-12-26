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
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <HeadingSmall title={title} description={description} />
        <Badge variant="outline" className="tabular-nums">
          Subtotal Akhir: {formatRupiah(group.closingBalance)}
        </Badge>
      </div>
      <ScrollArea className="w-full rounded-xl border shadow-xs">
        <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
          {group.rows.length === 0 ? (
            <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
              <p className="text-sm">Belum ada pos dana.</p>
              <p className="text-xs text-muted-foreground">
                Belum ada pos dana pada kategori {title.toLowerCase()}.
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
                {group.rows.map((row) => (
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
                    {formatNumber(group.openingBalance)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {formatNumber(group.inflows)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {formatNumber(group.outflows)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {formatNumber(group.transferNet)}
                  </TableCell>
                  <TableCell
                    className={`text-right tabular-nums whitespace-nowrap ${group.closingBalance < 0 ? "text-destructive" : ""}`}
                  >
                    {formatNumber(group.closingBalance)}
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

export function Isak35ReportView({ report }: { report: Isak35ReportData }) {
  const grandTotalInflows = report.unrestricted.inflows + report.restricted.inflows;
  const grandTotalOutflows = report.unrestricted.outflows + report.restricted.outflows;
  const grandTotalTransferNet = report.unrestricted.transferNet + report.restricted.transferNet;
  const netChange = report.grandTotalClosing - report.grandTotalOpening;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>Grand Total Saldo Akhir</CardDescription>
            <CardTitle
              className={`text-xl tabular-nums ${report.grandTotalClosing < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(report.grandTotalClosing)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2 border-t pt-3 text-xs">
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">
                  {FUND_RESTRICTION_LABELS.UNRESTRICTED}
                </span>
                <span
                  className={`text-sm font-semibold tabular-nums ${report.unrestricted.closingBalance < 0 ? "text-destructive" : ""}`}
                >
                  {formatRupiah(report.unrestricted.closingBalance)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">{FUND_RESTRICTION_LABELS.RESTRICTED}</span>
                <span
                  className={`text-sm font-semibold tabular-nums ${report.restricted.closingBalance < 0 ? "text-destructive" : ""}`}
                >
                  {formatRupiah(report.restricted.closingBalance)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Grand Total Saldo Awal</CardDescription>
            <CardTitle
              className={`text-xl tabular-nums ${report.grandTotalOpening < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(report.grandTotalOpening)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-2 border-t pt-3 text-xs">
              <span className="text-muted-foreground">Perubahan Bersih</span>
              <span
                className={`text-sm font-semibold tabular-nums ${netChange < 0 ? "text-destructive" : ""}`}
              >
                {formatRupiah(netChange)}
              </span>
            </div>
          </CardContent>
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

      <section className="flex flex-col gap-4">
        <HeadingSmall
          title="Grand Total Gabungan"
          description={`Periode ${formatDate(report.fromDate)} - ${formatDate(report.toDate)}`}
        />
        <ScrollArea className="w-full rounded-xl border shadow-xs">
          <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Keterangan</TableHead>
                  <TableHead className="text-right">Saldo Awal (Rp)</TableHead>
                  <TableHead className="text-right">Penerimaan (Rp)</TableHead>
                  <TableHead className="text-right">Pengeluaran (Rp)</TableHead>
                  <TableHead className="text-right">Transfer Bersih (Rp)</TableHead>
                  <TableHead className="text-right">Saldo Akhir (Rp)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow className="font-semibold">
                  <TableCell>Grand Total</TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {formatNumber(report.grandTotalOpening)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {formatNumber(grandTotalInflows)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {formatNumber(grandTotalOutflows)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {formatNumber(grandTotalTransferNet)}
                  </TableCell>
                  <TableCell
                    className={`text-right tabular-nums whitespace-nowrap ${report.grandTotalClosing < 0 ? "text-destructive" : ""}`}
                  >
                    {formatNumber(report.grandTotalClosing)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
          <ScrollBar orientation="horizontal" className="px-4" />
        </ScrollArea>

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
      </section>
    </div>
  );
}
