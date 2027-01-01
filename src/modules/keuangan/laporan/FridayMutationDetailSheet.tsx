import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatDate, formatRupiah } from "@/lib/format";
import type { FridayReportLine } from "@/types/keuangan";
import { FUND_RESTRICTION_LABELS, TX_TYPE_LABELS, VERIFICATION_STATUS_LABELS } from "../rules";
import { txTypeVariant, verificationVariant } from "../transaksi/TransaksiTable";

export function FridayMutationDetailSheet({
  line,
  onClose,
}: {
  line: FridayReportLine | null;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={line !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-none data-[side=right]:md:max-w-lg">
        <SheetHeader className="border-b px-6 py-4 pr-12">
          <SheetTitle>{line ? `Detail Mutasi ${line.txNumber}` : "Detail Mutasi"}</SheetTitle>
          <SheetDescription>{line ? formatDate(line.txDate) : ""}</SheetDescription>
          {line && (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Badge variant={txTypeVariant(line.type)}>{TX_TYPE_LABELS[line.type]}</Badge>
              <Badge variant={verificationVariant(line.verificationStatus)}>
                {VERIFICATION_STATUS_LABELS[line.verificationStatus]}
              </Badge>
            </div>
          )}
        </SheetHeader>

        {line && (
          <ScrollArea className="min-h-0 flex-1 overflow-hidden">
            <div className="px-6 py-6">
              <div className="flex flex-col gap-6 text-sm">
                <div className="flex flex-col gap-3 rounded-xl border p-4">
                  <div>
                    <div className="text-xs text-muted-foreground">Nominal</div>
                    <div className="text-xl font-semibold tabular-nums">
                      {formatRupiah(line.amount)}
                    </div>
                  </div>
                  <div className="border-t pt-3">
                    <div className="text-xs text-muted-foreground">Keterangan</div>
                    <div className="mt-0.5 whitespace-pre-wrap">{line.description}</div>
                  </div>
                </div>

                <div className="flex flex-col gap-3 rounded-xl border p-4">
                  <div>
                    <div className="text-xs text-muted-foreground">Pos Dana</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="font-medium">{line.fundName}</span>
                      <Badge
                        variant={
                          line.fundRestrictionType === "RESTRICTED" ? "secondary" : "outline"
                        }
                      >
                        {FUND_RESTRICTION_LABELS[line.fundRestrictionType]}
                      </Badge>
                    </div>
                  </div>
                  <div className="grid gap-3 border-t pt-3 sm:grid-cols-2">
                    <div>
                      <div className="text-xs text-muted-foreground">Kategori</div>
                      <div className="mt-0.5">{line.categoryName ?? "-"}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Pihak / Donatur</div>
                      <div className="mt-0.5">{line.counterpartyName ?? "-"}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </ScrollArea>
        )}
      </SheetContent>
    </Sheet>
  );
}
