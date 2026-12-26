import { ShieldCheck, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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

function FundGroupLedger({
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
    <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">{description}</p>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
          <span className="text-lg font-semibold tabular-nums text-primary dark:text-secondary shrink-0">
            {formatRupiah(total)}
          </span>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="border-t border-border pt-4 text-sm text-muted-foreground">
          Belum ada pos dana aktif.
        </p>
      ) : (
        <div className="divide-y divide-border border-t border-border">
          {items.map((fund) => (
            <div key={fund.id} className="flex items-center justify-between gap-3 py-3 text-sm">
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
    </div>
  );
}

export function PublicFinanceSection({ finance }: { finance: PublicMosquePageData["finance"] }) {
  const { fundBalances, verificationBadge, recentTransactions } = finance;
  if (!fundBalances && !verificationBadge && !recentTransactions) {
    return null;
  }

  return (
    <section id="keuangan" className="border-t border-border py-14 sm:py-20">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-primary dark:text-secondary">
              <Wallet className="size-3.5" aria-hidden="true" />
              <span>Keuangan ISAK 35</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Transparansi Keuangan</h2>
          </div>

          {verificationBadge && (
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-secondary/60 bg-secondary/20 px-3 py-1.5 text-xs font-medium text-foreground">
              <ShieldCheck
                className="size-3.5 text-primary dark:text-secondary shrink-0"
                aria-hidden="true"
              />
              <span>
                {verificationBadge.percentage}% transaksi telah diverifikasi Pengawas (
                {verificationBadge.scope === "YEAR" ? verificationBadge.year : "Keseluruhan"})
              </span>
            </span>
          )}
        </div>

        {fundBalances && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-secondary/60 bg-secondary/15 px-6 py-5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Total Saldo Kas &amp; Pos Dana
                </p>
                <p className="text-xs text-muted-foreground">
                  Disajikan berdasarkan klasifikasi aset bersih ISAK 35
                </p>
              </div>
              <p className="text-3xl sm:text-4xl font-bold tabular-nums tracking-tight">
                {formatRupiah(fundBalances.totalBalance)}
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <FundGroupLedger
                title={FUND_RESTRICTION_LABELS.UNRESTRICTED}
                description="Operasional & kegiatan umum masjid"
                items={fundBalances.unrestricted}
                total={fundBalances.unrestrictedTotal}
              />
              <FundGroupLedger
                title={FUND_RESTRICTION_LABELS.RESTRICTED}
                description="Amanah khusus sesuai peruntukan"
                items={fundBalances.restricted}
                total={fundBalances.restrictedTotal}
              />
            </div>
          </div>
        )}

        {recentTransactions && (
          <div className="rounded-2xl border border-border bg-card overflow-hidden">
            <div className="px-6 py-4 border-b border-border space-y-1">
              <h3 className="text-base font-semibold tracking-tight">Transaksi Terbaru</h3>
              <p className="text-sm text-muted-foreground">
                Menampilkan hingga 15 pemasukan dan pengeluaran tercatat terbaru (mutasi internal
                disembunyikan).
              </p>
            </div>

            {recentTransactions.length === 0 ? (
              <p className="px-6 py-6 text-sm text-muted-foreground">
                Belum ada transaksi publik yang tercatat.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-6">Tanggal</TableHead>
                      <TableHead>Keterangan</TableHead>
                      <TableHead>Pos Dana</TableHead>
                      <TableHead>Pihak</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right pr-6">Nominal</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentTransactions.map((tx) => (
                      <TableRow key={tx.id}>
                        <TableCell className="pl-6 whitespace-nowrap text-xs">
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
                            className="rounded-full text-[11px] whitespace-nowrap"
                          >
                            {VERIFICATION_STATUS_LABELS[tx.verificationStatus]}
                          </Badge>
                        </TableCell>
                        <TableCell
                          className={`pr-6 text-right font-medium tabular-nums whitespace-nowrap ${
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
          </div>
        )}
      </div>
    </section>
  );
}
