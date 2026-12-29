import { ShieldCheck, Wallet } from "lucide-react";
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
import { FUND_RESTRICTION_LABELS, VERIFICATION_STATUS_LABELS } from "@/modules/keuangan/rules";
import type { PublicFundBalanceItem, PublicMosquePageData } from "./server";

function FundGroupCard({
  title,
  description,
  items,
  total,
}: {
  title: string;
  description: string;
  items: PublicFundBalanceItem[];
  total: number;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardDescription>{description}</CardDescription>
        <CardTitle className="flex items-center justify-between gap-2 text-lg">
          <span>{title}</span>
          <span className="tabular-nums text-primary">{formatRupiah(total)}</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada pos dana aktif.</p>
        ) : (
          <div className="divide-y">
            {items.map((fund) => (
              <div key={fund.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <div className="min-w-0">
                  <p className="font-medium truncate">{fund.name}</p>
                  {fund.description && (
                    <p className="text-xs text-muted-foreground truncate">{fund.description}</p>
                  )}
                </div>
                <span className="font-medium tabular-nums shrink-0">
                  {formatRupiah(fund.balance)}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function PublicFinanceSection({ finance }: { finance: PublicMosquePageData["finance"] }) {
  const { fundBalances, verificationBadge, recentTransactions } = finance;
  if (!fundBalances && !verificationBadge && !recentTransactions) {
    return null;
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Wallet className="size-5 text-primary" />
          <h2 className="text-xl font-semibold tracking-tight">Transparansi Keuangan</h2>
        </div>
        {verificationBadge && (
          <Badge variant="secondary" className="w-fit gap-1.5 py-1 px-2.5">
            <ShieldCheck className="size-3.5 text-primary" />
            <span>
              {verificationBadge.percentage}% transaksi telah diverifikasi Pengawas (
              {verificationBadge.scope === "YEAR" ? verificationBadge.year : "Keseluruhan"})
            </span>
          </Badge>
        )}
      </div>

      {fundBalances && (
        <div className="space-y-4">
          <Card className="bg-primary/5 border-primary/25">
            <CardContent className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Saldo Kas &amp; Pos Dana</p>
                <p className="text-xs text-muted-foreground">
                  Disajikan berdasarkan klasifikasi aset bersih ISAK 35
                </p>
              </div>
              <p className="text-2xl font-bold tabular-nums tracking-tight">
                {formatRupiah(fundBalances.totalBalance)}
              </p>
            </CardContent>
          </Card>
          <div className="grid gap-4 md:grid-cols-2">
            <FundGroupCard
              title={FUND_RESTRICTION_LABELS.UNRESTRICTED}
              description="Operasional & kegiatan umum masjid"
              items={fundBalances.unrestricted}
              total={fundBalances.unrestrictedTotal}
            />
            <FundGroupCard
              title={FUND_RESTRICTION_LABELS.RESTRICTED}
              description="Amanah khusus sesuai peruntukan"
              items={fundBalances.restricted}
              total={fundBalances.restrictedTotal}
            />
          </div>
        </div>
      )}

      {recentTransactions && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Transaksi Terbaru</CardTitle>
            <CardDescription>
              Menampilkan hingga 15 pemasukan dan pengeluaran tercatat terbaru (mutasi internal
              disembunyikan).
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0 sm:px-6 sm:pb-6">
            {recentTransactions.length === 0 ? (
              <p className="px-6 pb-6 sm:p-0 text-sm text-muted-foreground">
                Belum ada transaksi publik yang tercatat.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tanggal</TableHead>
                      <TableHead>Keterangan</TableHead>
                      <TableHead>Pos Dana</TableHead>
                      <TableHead>Pihak</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Nominal</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentTransactions.map((tx) => (
                      <TableRow key={tx.id}>
                        <TableCell className="whitespace-nowrap text-xs">
                          {formatDate(tx.txDate)}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-sm">{tx.description}</div>
                          {tx.categoryName && (
                            <div className="text-xs text-muted-foreground">{tx.categoryName}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="text-xs font-medium">{tx.fundName}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {FUND_RESTRICTION_LABELS[tx.fundRestrictionType]}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {tx.displayCounterparty || "-"}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={tx.verificationStatus === "VERIFIED" ? "default" : "outline"}
                            className="text-[11px] whitespace-nowrap"
                          >
                            {VERIFICATION_STATUS_LABELS[tx.verificationStatus]}
                          </Badge>
                        </TableCell>
                        <TableCell
                          className={`text-right font-medium tabular-nums whitespace-nowrap ${
                            tx.type === "INCOME"
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-destructive"
                          }`}
                        >
                          {tx.type === "INCOME" ? "+" : "-"}
                          {formatRupiah(tx.amount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </section>
  );
}
