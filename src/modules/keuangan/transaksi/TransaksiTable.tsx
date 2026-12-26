import {
  ArrowRight,
  Ban,
  Lock,
  MoreHorizontal,
  Paperclip,
  Pencil,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { FinancialTxType, VerificationStatus } from "@/db/schema/keuangan";
import { formatDate, formatNumber } from "@/lib/format";
import type { FinancialTransactionItem } from "@/types/keuangan";
import {
  canEditTransaction,
  FUND_RESTRICTION_LABELS,
  TX_STATUS_LABELS,
  TX_TYPE_LABELS,
  VERIFICATION_STATUS_LABELS,
} from "../rules";

function txTypeVariant(type: FinancialTxType): "default" | "secondary" | "outline" {
  if (type === "INCOME") return "default";
  if (type === "EXPENSE") return "secondary";
  return "outline";
}

function verificationVariant(
  status: VerificationStatus
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "VERIFIED") return "default";
  if (status === "NEEDS_CLARIFICATION") return "destructive";
  return "outline";
}

export function TransaksiTable({
  transactions,
  canEdit,
  canVoid,
  canVerify,
  onEdit,
  onVoid,
  onVerify,
}: {
  transactions: FinancialTransactionItem[];
  canEdit: boolean;
  canVoid: boolean;
  canVerify: boolean;
  onEdit: (tx: FinancialTransactionItem) => void;
  onVoid: (tx: FinancialTransactionItem) => void;
  onVerify: (tx: FinancialTransactionItem) => void;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="min-w-36">No. &amp; Tanggal</TableHead>
          <TableHead className="min-w-60">Jenis &amp; Keterangan</TableHead>
          <TableHead className="min-w-40">Akun Kas</TableHead>
          <TableHead className="min-w-48">Pos Dana (ISAK 35)</TableHead>
          <TableHead className="min-w-40">Kategori / Proker</TableHead>
          <TableHead className="min-w-32 text-right">Nominal (Rp)</TableHead>
          <TableHead className="min-w-40">Status &amp; Verifikasi</TableHead>
          <TableHead className="w-16 text-right">Aksi</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((tx) => {
          const isVoided = tx.status === "VOIDED";
          const showVerify = canVerify && tx.status === "POSTED";
          const showEdit = canEdit && !tx.isPeriodLocked && canEditTransaction(tx);
          const showVoid = canVoid && !tx.isPeriodLocked && tx.status === "POSTED";
          const hasPrimaryActions = showVerify || showEdit;
          const hasAnyAction = hasPrimaryActions || showVoid;

          return (
            <TableRow key={tx.id} className={isVoided ? "opacity-60" : ""}>
              <TableCell className="text-xs whitespace-nowrap">
                <div className="flex items-center gap-1 font-mono font-medium">
                  <span className={isVoided ? "line-through" : ""}>{tx.txNumber}</span>
                  {tx.isPeriodLocked && (
                    <span title="Periode terkunci (Tutup Buku)">
                      <Lock className="size-3 text-muted-foreground" />
                    </span>
                  )}
                </div>
                <div className="text-muted-foreground">{formatDate(tx.txDate)}</div>
              </TableCell>

              <TableCell className="max-w-xs whitespace-normal">
                <div className="mb-1 flex flex-wrap items-center gap-1.5">
                  <Badge variant={txTypeVariant(tx.type)}>{TX_TYPE_LABELS[tx.type]}</Badge>
                  {tx.attachmentFileId && (
                    <a
                      href={`/api/files/${tx.attachmentFileId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 text-xs text-primary hover:underline"
                      title={tx.attachmentFileName ?? "Lihat bukti"}
                    >
                      <Paperclip className="size-3" />
                      <span>Bukti</span>
                    </a>
                  )}
                </div>
                <div className={`text-sm ${isVoided ? "line-through" : ""}`}>{tx.description}</div>
                {tx.counterpartyName && (
                  <div className="text-xs text-muted-foreground">Pihak: {tx.counterpartyName}</div>
                )}
                {tx.voidReason && (
                  <div className="mt-0.5 text-xs text-destructive">
                    Alasan void: {tx.voidReason}
                  </div>
                )}
              </TableCell>

              <TableCell className="max-w-48 text-xs whitespace-normal">
                {tx.type === "TRANSFER" && tx.destinationAccountName ? (
                  <div className="flex flex-wrap items-center gap-1">
                    <span>{tx.accountName}</span>
                    <ArrowRight className="size-3 shrink-0 text-muted-foreground" />
                    <span>{tx.destinationAccountName}</span>
                  </div>
                ) : (
                  <span>{tx.accountName}</span>
                )}
              </TableCell>

              <TableCell className="max-w-56 text-xs whitespace-normal">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="font-medium">{tx.fundName}</span>
                    {tx.type === "TRANSFER" && tx.destinationFundName && (
                      <>
                        <ArrowRight className="size-3 shrink-0 text-muted-foreground" />
                        <span className="font-medium">{tx.destinationFundName}</span>
                      </>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Badge
                      variant={tx.fundRestrictionType === "RESTRICTED" ? "secondary" : "outline"}
                    >
                      {FUND_RESTRICTION_LABELS[tx.fundRestrictionType]}
                    </Badge>
                    {tx.type === "TRANSFER" &&
                      tx.destinationFundRestrictionType &&
                      tx.destinationFundRestrictionType !== tx.fundRestrictionType && (
                        <Badge
                          variant={
                            tx.destinationFundRestrictionType === "RESTRICTED"
                              ? "secondary"
                              : "outline"
                          }
                        >
                          -&gt; {FUND_RESTRICTION_LABELS[tx.destinationFundRestrictionType]}
                        </Badge>
                      )}
                  </div>
                </div>
              </TableCell>

              <TableCell className="max-w-48 text-xs whitespace-normal">
                <div>{tx.categoryName ?? (tx.type === "TRANSFER" ? "Mutasi Kas" : "-")}</div>
                {tx.workProgramTitle && (
                  <div className="text-muted-foreground">Proker: {tx.workProgramTitle}</div>
                )}
              </TableCell>

              <TableCell
                className={`text-right font-medium tabular-nums whitespace-nowrap ${
                  isVoided ? "text-muted-foreground line-through" : ""
                }`}
              >
                {formatNumber(tx.amount)}
              </TableCell>

              <TableCell className="max-w-48 text-xs whitespace-normal">
                <div className="flex flex-col gap-1">
                  <Badge variant={isVoided ? "destructive" : "outline"}>
                    {TX_STATUS_LABELS[tx.status]}
                  </Badge>
                  {!isVoided && (
                    <Badge variant={verificationVariant(tx.verificationStatus)}>
                      {VERIFICATION_STATUS_LABELS[tx.verificationStatus]}
                    </Badge>
                  )}
                  {tx.verificationNote && (
                    <div className="text-muted-foreground">{tx.verificationNote}</div>
                  )}
                </div>
              </TableCell>

              <TableCell className="text-right">
                {!hasAnyAction ? (
                  <span className="text-muted-foreground">-</span>
                ) : (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Aksi untuk ${tx.txNumber}`}
                        />
                      }
                    >
                      <MoreHorizontal />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      {hasPrimaryActions && (
                        <DropdownMenuGroup>
                          {showVerify && (
                            <DropdownMenuItem onClick={() => onVerify(tx)}>
                              <ShieldCheck />
                              <span>Verifikasi</span>
                            </DropdownMenuItem>
                          )}
                          {showEdit && (
                            <DropdownMenuItem onClick={() => onEdit(tx)}>
                              <Pencil />
                              <span>Edit Transaksi</span>
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuGroup>
                      )}
                      {hasPrimaryActions && showVoid && <DropdownMenuSeparator />}
                      {showVoid && (
                        <DropdownMenuGroup>
                          <DropdownMenuItem variant="destructive" onClick={() => onVoid(tx)}>
                            <Ban />
                            <span>Batalkan (Void)</span>
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
