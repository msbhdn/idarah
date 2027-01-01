import { ArrowRight, Ban, ExternalLink, Lock, Paperclip, Pencil, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatDate, formatFileSize, formatRupiah } from "@/lib/format";
import type { FinancialTransactionItem } from "@/types/keuangan";
import {
  canEditTransaction,
  FUND_RESTRICTION_LABELS,
  TX_STATUS_LABELS,
  TX_TYPE_LABELS,
  VERIFICATION_STATUS_LABELS,
} from "../rules";
import { txTypeVariant, verificationVariant } from "./TransaksiTable";

export function TransaksiDetailSheet({
  transaction,
  canEdit,
  canVoid,
  canVerify,
  onClose,
  onEdit,
  onVoid,
  onVerify,
}: {
  transaction: FinancialTransactionItem | null;
  canEdit: boolean;
  canVoid: boolean;
  canVerify: boolean;
  onClose: () => void;
  onEdit: (tx: FinancialTransactionItem) => void;
  onVoid: (tx: FinancialTransactionItem) => void;
  onVerify: (tx: FinancialTransactionItem) => void;
}) {
  const isVoided = transaction?.status === "VOIDED";
  const showVerify = transaction !== null && canVerify && transaction.status === "POSTED";
  const showEdit =
    transaction !== null &&
    canEdit &&
    !transaction.isPeriodLocked &&
    canEditTransaction(transaction);
  const showVoid =
    transaction !== null &&
    canVoid &&
    !transaction.isPeriodLocked &&
    transaction.status === "POSTED";
  const showClassification =
    transaction !== null &&
    (transaction.type !== "TRANSFER" ||
      Boolean(transaction.categoryName) ||
      Boolean(transaction.workProgramTitle) ||
      Boolean(transaction.counterpartyName));

  return (
    <Sheet
      open={transaction !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-none data-[side=right]:md:max-w-2xl">
        <SheetHeader className="border-b px-6 py-4 pr-12">
          <SheetTitle>
            {transaction ? `Detail Transaksi ${transaction.txNumber}` : "Detail Transaksi"}
          </SheetTitle>
          <SheetDescription>{transaction ? formatDate(transaction.txDate) : ""}</SheetDescription>
        </SheetHeader>

        {transaction && (
          <ScrollArea className="min-h-0 flex-1 overflow-hidden">
            <div className="px-6 py-6">
              <div className="flex flex-col gap-6 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={txTypeVariant(transaction.type)}>
                    {TX_TYPE_LABELS[transaction.type]}
                  </Badge>
                  <Badge variant={isVoided ? "destructive" : "outline"}>
                    {TX_STATUS_LABELS[transaction.status]}
                  </Badge>
                  {!isVoided && (
                    <Badge variant={verificationVariant(transaction.verificationStatus)}>
                      {VERIFICATION_STATUS_LABELS[transaction.verificationStatus]}
                    </Badge>
                  )}
                  {transaction.isPeriodLocked && (
                    <Badge variant="outline">
                      <Lock data-icon="inline-start" />
                      <span>Periode Terkunci</span>
                    </Badge>
                  )}
                </div>

                <div className="flex flex-col gap-3 rounded-xl border p-4">
                  <div>
                    <div className="text-xs text-muted-foreground">Nominal</div>
                    <div
                      className={`text-xl font-semibold tabular-nums ${
                        isVoided ? "text-muted-foreground line-through" : ""
                      }`}
                    >
                      {formatRupiah(transaction.amount)}
                    </div>
                  </div>
                  <div className="border-t pt-3">
                    <div className="text-xs text-muted-foreground">Keterangan</div>
                    <div className={`mt-0.5 whitespace-pre-wrap ${isVoided ? "line-through" : ""}`}>
                      {transaction.description}
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 font-medium">Akun Kas &amp; Pos Dana (ISAK 35)</h4>
                  <div className="flex flex-col gap-3 rounded-xl border p-4">
                    <div>
                      <div className="text-xs text-muted-foreground">Akun Kas</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 font-medium">
                        <span>{transaction.accountName}</span>
                        {transaction.type === "TRANSFER" && transaction.destinationAccountName && (
                          <>
                            <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
                            <span>{transaction.destinationAccountName}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="border-t pt-3">
                      <div className="text-xs text-muted-foreground">Pos Dana</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium">{transaction.fundName}</span>
                          <Badge
                            variant={
                              transaction.fundRestrictionType === "RESTRICTED"
                                ? "secondary"
                                : "outline"
                            }
                          >
                            {FUND_RESTRICTION_LABELS[transaction.fundRestrictionType]}
                          </Badge>
                        </div>
                        {transaction.type === "TRANSFER" &&
                          transaction.destinationFundName &&
                          transaction.destinationFundRestrictionType && (
                            <>
                              <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-medium">
                                  {transaction.destinationFundName}
                                </span>
                                <Badge
                                  variant={
                                    transaction.destinationFundRestrictionType === "RESTRICTED"
                                      ? "secondary"
                                      : "outline"
                                  }
                                >
                                  {
                                    FUND_RESTRICTION_LABELS[
                                      transaction.destinationFundRestrictionType
                                    ]
                                  }
                                </Badge>
                              </div>
                            </>
                          )}
                      </div>
                    </div>
                  </div>
                </div>

                {showClassification && (
                  <div>
                    <h4 className="mb-2 font-medium">Klasifikasi &amp; Pihak</h4>
                    <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2">
                      <div>
                        <div className="text-xs text-muted-foreground">Kategori</div>
                        <div className="mt-0.5">{transaction.categoryName ?? "-"}</div>
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground">Program Kerja</div>
                        <div className="mt-0.5">{transaction.workProgramTitle ?? "-"}</div>
                      </div>
                      <div className="sm:col-span-2">
                        <div className="text-xs text-muted-foreground">
                          Pihak / Donatur / Vendor
                        </div>
                        <div className="mt-0.5">{transaction.counterpartyName ?? "-"}</div>
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <h4 className="mb-2 font-medium">Lampiran Bukti</h4>
                  {transaction.attachmentFileId ? (
                    <div className="flex flex-col gap-3 rounded-xl border p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2">
                          <Paperclip className="size-4 shrink-0 text-muted-foreground" />
                          <div className="min-w-0">
                            <div className="truncate font-medium">
                              {transaction.attachmentFileName ?? "Bukti transaksi"}
                            </div>
                            {transaction.attachmentSizeBytes ? (
                              <div className="text-xs text-muted-foreground tabular-nums">
                                {formatFileSize(transaction.attachmentSizeBytes)}
                              </div>
                            ) : null}
                          </div>
                        </div>
                        <a
                          href={`/api/files/${transaction.attachmentFileId}`}
                          target="_blank"
                          rel="noreferrer"
                          className={buttonVariants({ variant: "outline", size: "sm" })}
                        >
                          <ExternalLink data-icon="inline-start" />
                          <span>Buka</span>
                        </a>
                      </div>
                      {transaction.attachmentMimeType?.startsWith("image/") && (
                        <img
                          src={`/api/files/${transaction.attachmentFileId}`}
                          alt={transaction.attachmentFileName ?? "Bukti transaksi"}
                          className="max-h-64 w-full rounded-lg border object-contain"
                        />
                      )}
                    </div>
                  ) : (
                    <p className="rounded-xl border px-4 py-3 text-xs text-muted-foreground">
                      Tidak ada lampiran bukti.
                    </p>
                  )}
                </div>

                <Separator />

                <div className="flex flex-col gap-3">
                  <h4 className="font-medium">Jejak Verifikasi &amp; Audit</h4>
                  <div className="flex flex-col gap-2 text-xs">
                    <div className="text-muted-foreground">
                      Dicatat oleh{" "}
                      <span className="font-medium text-foreground">
                        {transaction.createdByName ?? "-"}
                      </span>{" "}
                      pada {formatDate(transaction.createdAt)}.
                    </div>
                    <div className="text-muted-foreground">
                      Status verifikasi:{" "}
                      <span className="font-medium text-foreground">
                        {VERIFICATION_STATUS_LABELS[transaction.verificationStatus]}
                      </span>
                      {(transaction.verifiedByName || transaction.verifiedAt) && (
                        <>
                          {" "}
                          oleh{" "}
                          <span className="font-medium text-foreground">
                            {transaction.verifiedByName ?? "-"}
                          </span>{" "}
                          pada {formatDate(transaction.verifiedAt)}.
                        </>
                      )}
                    </div>
                    {transaction.verificationNote && (
                      <div className="rounded-lg border bg-muted/40 px-3 py-2 text-foreground">
                        <span className="text-muted-foreground">Catatan verifikasi: </span>
                        {transaction.verificationNote}
                      </div>
                    )}
                  </div>

                  {isVoided && (
                    <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-xs">
                      <div className="font-medium text-destructive">Riwayat Pembatalan (Void)</div>
                      <div className="mt-1 text-muted-foreground">
                        Dibatalkan oleh {transaction.voidedByName ?? "-"} pada{" "}
                        {formatDate(transaction.voidedAt)}.
                      </div>
                      <div className="mt-0.5">Alasan: {transaction.voidReason || "-"}</div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </ScrollArea>
        )}

        <SheetFooter className="flex-col-reverse border-t px-6 py-4 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose}>
            Tutup
          </Button>
          {transaction && showVoid && (
            <Button variant="destructive" onClick={() => onVoid(transaction)}>
              <Ban data-icon="inline-start" />
              <span>Batalkan (Void)</span>
            </Button>
          )}
          {transaction && showEdit && (
            <Button variant="outline" onClick={() => onEdit(transaction)}>
              <Pencil data-icon="inline-start" />
              <span>Edit Transaksi</span>
            </Button>
          )}
          {transaction && showVerify && (
            <Button variant="default" onClick={() => onVerify(transaction)}>
              <ShieldCheck data-icon="inline-start" />
              <span>Verifikasi</span>
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
