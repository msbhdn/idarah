import { Archive, CheckCircle2, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { HeadingSmall } from "@/components/heading-small";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import type { BoardPeriodStatus } from "@/db/schema/kelembagaan";
import { formatDate } from "@/lib/format";
import type { BoardPeriodItem, LegalDocOption } from "@/types/kelembagaan";
import { BOARD_PERIOD_STATUS_LABELS } from "../rules";
import { PeriodeFormDialog } from "./PeriodeFormDialog";
import { PeriodeTransitionDialog, type PeriodeTransitionTarget } from "./PeriodeTransitionDialog";

function statusBadgeVariant(status: BoardPeriodStatus): "default" | "secondary" | "outline" {
  if (status === "ACTIVE") return "default";
  if (status === "DRAFT") return "secondary";
  return "outline";
}

function PeriodeActions({
  period,
  canEdit,
  canApprove,
  size,
  onEdit,
  onTransition,
}: {
  period: BoardPeriodItem;
  canEdit: boolean;
  canApprove: boolean;
  size: "xs" | "sm";
  onEdit: (period: BoardPeriodItem) => void;
  onTransition: (target: PeriodeTransitionTarget) => void;
}) {
  return (
    <>
      {canEdit && period.status !== "ARCHIVED" && (
        <Button variant="outline" size={size} onClick={() => onEdit(period)}>
          <Pencil data-icon="inline-start" />
          <span>Edit</span>
        </Button>
      )}
      {canApprove && period.status === "DRAFT" && (
        <Button size={size} onClick={() => onTransition({ period, toStatus: "ACTIVE" })}>
          <CheckCircle2 data-icon="inline-start" />
          <span>Aktifkan</span>
        </Button>
      )}
      {canApprove && period.status === "ACTIVE" && (
        <Button
          variant="outline"
          size={size}
          onClick={() => onTransition({ period, toStatus: "ARCHIVED" })}
        >
          <Archive data-icon="inline-start" />
          <span>Arsipkan</span>
        </Button>
      )}
    </>
  );
}

export function PeriodePage({
  slug,
  canEdit,
  canApprove,
  periods,
  legalDocs,
}: {
  slug?: string;
  canEdit: boolean;
  canApprove: boolean;
  periods: BoardPeriodItem[];
  legalDocs: LegalDocOption[];
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BoardPeriodItem | null>(null);
  const [confirmTransition, setConfirmTransition] = useState<PeriodeTransitionTarget | null>(null);

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(item: BoardPeriodItem) {
    setEditing(item);
    setDialogOpen(true);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <HeadingSmall
          title="Periode Kepengurusan"
          description="Atur periode masa bakti, hanya 1 periode aktif pada satu waktu"
        />
        {canEdit && (
          <Button onClick={openCreate}>
            <Plus data-icon="inline-start" />
            <span>Tambah Periode</span>
          </Button>
        )}
      </div>

      <ScrollArea className="w-full rounded-xl border shadow-xs">
        <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
          {periods.length === 0 ? (
            <div className="grid gap-0.5 pt-4 pb-3.5 px-8 text-center">
              <p className="text-sm">Belum ada periode kepengurusan.</p>
              <p className="text-xs text-muted-foreground">
                Tambahkan periode pertama untuk mulai menyusun struktur DKM dan program kerja.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-70">Nama Periode</TableHead>
                  <TableHead>Masa Bakti</TableHead>
                  <TableHead>SK Pengangkatan</TableHead>
                  <TableHead className="w-20">Status</TableHead>
                  {(canEdit || canApprove) && (
                    <TableHead className="min-w-20 text-right">Aksi</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {periods.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="max-w-70 whitespace-normal font-medium">
                      {p.name}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(p.startDate)} - {formatDate(p.endDate)}
                    </TableCell>
                    <TableCell className="max-w-60 whitespace-normal">
                      {p.decreeTitle ? (
                        <div>
                          {p.decreeNumber && (
                            <div className="text-xs text-muted-foreground">{p.decreeNumber}</div>
                          )}
                          <div>{p.decreeTitle}</div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusBadgeVariant(p.status)}>
                        {BOARD_PERIOD_STATUS_LABELS[p.status]}
                      </Badge>
                    </TableCell>
                    {(canEdit || canApprove) && (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <PeriodeActions
                            period={p}
                            canEdit={canEdit}
                            canApprove={canApprove}
                            size="xs"
                            onEdit={openEdit}
                            onTransition={setConfirmTransition}
                          />
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
        <ScrollBar orientation="horizontal" className="px-4" />
      </ScrollArea>

      <PeriodeFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        slug={slug}
        editing={editing}
        legalDocs={legalDocs}
      />

      <PeriodeTransitionDialog
        target={confirmTransition}
        slug={slug}
        onClose={() => setConfirmTransition(null)}
      />
    </div>
  );
}
