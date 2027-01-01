import { Ban, Eye, Lock, MoreHorizontal, Paperclip, Pencil, ShieldCheck } from "lucide-react";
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
  TX_STATUS_LABELS,
  TX_TYPE_LABELS,
  VERIFICATION_STATUS_LABELS,
} from "../rules";

export function txTypeVariant(type: FinancialTxType): "default" | "secondary" | "outline" {
  if (type === "INCOME") return "default";
  if (type === "EXPENSE") return "secondary";
  return "outline";
}

export function verificationVariant(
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
  onViewDetail,
  onEdit,
  onVoid,
  onVerify,
}: {
  transactions: FinancialTransactionItem[];
  canEdit: boolean;
  canVoid: boolean;
  canVerify: boolean;
  onViewDetail: (tx: FinancialTransactionItem) => void;
  onEdit: (tx: FinancialTransactionItem) => void;
  onVoid: (tx: FinancialTransactionItem) => void;
  onVerify: (tx: FinancialTransactionItem) => void;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="min-w-36">No. &amp; Tanggal</TableHead>
          <TableHead className="min-w-64">Jenis &amp; Keterangan</TableHead>
          <TableHead className="min-w-32 text-right">Nominal (Rp)</TableHead>
          <TableHead className="min-w-44">Status &amp; Verifikasi</TableHead>
          <TableHead className="w-24 text-right">Aksi</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((tx) => {
          const isVoided = tx.status === "VOIDED";
          const showVerify = canVerify && tx.status === "POSTED";
          const showEdit = canEdit && !tx.isPeriodLocked && canEditTransaction(tx);
          const showVoid = canVoid && !tx.isPeriodLocked && tx.status === "POSTED";
          const actionCount = 1 + Number(showVerify) + Number(showEdit) + Number(showVoid);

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

              <TableCell className="max-w-md whitespace-normal">
                <div className="mb-1 flex flex-wrap items-center gap-1.5">
                  <Badge variant={txTypeVariant(tx.type)}>{TX_TYPE_LABELS[tx.type]}</Badge>
                  {tx.attachmentFileId && (
                    <span
                      className="inline-flex items-center text-muted-foreground"
                      title={tx.attachmentFileName ?? "Memiliki lampiran"}
                      aria-label={tx.attachmentFileName ?? "Memiliki lampiran"}
                    >
                      <Paperclip className="size-3.5" />
                    </span>
                  )}
                </div>
                <div className={`line-clamp-2 text-sm ${isVoided ? "line-through" : ""}`}>
                  {tx.description}
                </div>
              </TableCell>

              <TableCell
                className={`text-right font-medium tabular-nums whitespace-nowrap ${
                  isVoided ? "text-muted-foreground line-through" : ""
                }`}
              >
                {formatNumber(tx.amount)}
              </TableCell>

              <TableCell className="text-xs whitespace-nowrap">
                <div className="flex flex-col items-start gap-1">
                  <Badge variant={isVoided ? "destructive" : "outline"}>
                    {TX_STATUS_LABELS[tx.status]}
                  </Badge>
                  {!isVoided && (
                    <Badge variant={verificationVariant(tx.verificationStatus)}>
                      {VERIFICATION_STATUS_LABELS[tx.verificationStatus]}
                    </Badge>
                  )}
                </div>
              </TableCell>

              <TableCell className="text-right">
                {actionCount === 1 ? (
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => onViewDetail(tx)}
                    aria-label={`Lihat detail ${tx.txNumber}`}
                  >
                    <Eye data-icon="inline-start" />
                    <span>Detail</span>
                  </Button>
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
                      <DropdownMenuGroup>
                        <DropdownMenuItem onClick={() => onViewDetail(tx)}>
                          <Eye />
                          <span>Lihat Detail</span>
                        </DropdownMenuItem>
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
                      {showVoid && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuGroup>
                            <DropdownMenuItem variant="destructive" onClick={() => onVoid(tx)}>
                              <Ban />
                              <span>Batalkan (Void)</span>
                            </DropdownMenuItem>
                          </DropdownMenuGroup>
                        </>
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
