import { CheckCircle2, ListChecks, Pencil, Play, RotateCcw, Send, XCircle } from "lucide-react";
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
import type { WorkProgramStatus } from "@/db/schema/kelembagaan";
import { formatDate, formatRupiah } from "@/lib/format";
import type { WorkProgramItem } from "@/types/kelembagaan";
import {
  canEditWorkProgramDetails,
  canUpdateWorkProgramProgress,
  WORK_PROGRAM_STATUS_LABELS,
} from "../rules";

function statusVariant(
  status: WorkProgramStatus
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "COMPLETED" || status === "APPROVED") return "default";
  if (status === "IN_PROGRESS" || status === "SUBMITTED") return "secondary";
  if (status === "CANCELLED") return "destructive";
  return "outline";
}

export function ProkerTable({
  programs,
  canApprove,
  canStartOrComplete,
  canManageProgram,
  busy,
  onOpenRab,
  onEdit,
  onOpenProgress,
  onTransition,
  onOpenNote,
}: {
  programs: WorkProgramItem[];
  canApprove: boolean;
  canStartOrComplete: boolean;
  canManageProgram: (p: WorkProgramItem) => boolean;
  busy: boolean;
  onOpenRab: (p: WorkProgramItem) => void;
  onEdit: (p: WorkProgramItem) => void;
  onOpenProgress: (p: WorkProgramItem) => void;
  onTransition: (p: WorkProgramItem, toStatus: WorkProgramStatus) => void;
  onOpenNote: (p: WorkProgramItem, toStatus: "DRAFT" | "CANCELLED") => void;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Program Kerja</TableHead>
          <TableHead>Bidang &amp; Periode</TableHead>
          <TableHead>Estimasi RAB</TableHead>
          <TableHead>Progres</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Aksi</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {programs.map((p) => {
          const editable = canManageProgram(p);
          return (
            <TableRow key={p.id}>
              <TableCell className="max-w-xs">
                <div className="font-medium">{p.title}</div>
                {(p.startDate || p.endDate) && (
                  <div className="text-xs text-muted-foreground">
                    {formatDate(p.startDate, "")}
                    {p.endDate ? ` - ${formatDate(p.endDate, "")}` : ""}
                  </div>
                )}
                {p.revisionNote && (
                  <div className="mt-1 whitespace-normal text-xs text-destructive">
                    Catatan: {p.revisionNote}
                  </div>
                )}
              </TableCell>
              <TableCell className="text-xs">
                <div className="font-medium">{p.departmentName}</div>
                <div className="text-muted-foreground">{p.periodName}</div>
              </TableCell>
              <TableCell className="text-xs">
                <div className="font-medium">{formatRupiah(p.budgetAmount)}</div>
                <div className="text-muted-foreground">{p.budgetItems.length} item RAB</div>
                {(() => {
                  const absorptionPct =
                    p.budgetAmount > 0
                      ? Math.round((p.realizedAmount / p.budgetAmount) * 100)
                      : null;
                  const isOverBudget = p.budgetAmount > 0 && p.realizedAmount > p.budgetAmount;
                  return (
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      <span
                        className={
                          isOverBudget ? "font-medium text-destructive" : "text-muted-foreground"
                        }
                      >
                        Realisasi: {formatRupiah(p.realizedAmount)}
                        {absorptionPct !== null ? ` (${absorptionPct}%)` : ""}
                      </span>
                      {isOverBudget && (
                        <Badge variant="destructive" className="px-1.5 py-0 text-[10px]">
                          Over-budget
                        </Badge>
                      )}
                    </div>
                  );
                })()}
              </TableCell>
              <TableCell className="min-w-28">
                <div className="flex items-center gap-2 text-xs">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${p.progressPct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right tabular-nums">{p.progressPct}%</span>
                </div>
              </TableCell>
              <TableCell>
                <div className="flex flex-col gap-1">
                  <Badge variant={statusVariant(p.status)}>
                    {WORK_PROGRAM_STATUS_LABELS[p.status]}
                  </Badge>
                  {p.isPublic && <span className="text-[10px] text-muted-foreground">Publik</span>}
                </div>
              </TableCell>
              <TableCell className="text-right">
                <div className="flex flex-wrap justify-end gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenRab(p)}
                    title="Rincian RAB"
                  >
                    <ListChecks data-icon="inline-start" />
                    <span>RAB</span>
                  </Button>
                  {editable && canEditWorkProgramDetails(p.status) && (
                    <Button
                      variant="outline"
                      size="icon-sm"
                      disabled={busy}
                      onClick={() => onEdit(p)}
                      aria-label="Edit program kerja"
                      title="Edit program kerja"
                    >
                      <Pencil />
                    </Button>
                  )}
                  {editable && canUpdateWorkProgramProgress(p.status) && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => onOpenProgress(p)}
                    >
                      Progres
                    </Button>
                  )}
                  {editable && canStartOrComplete && p.status === "DRAFT" && (
                    <Button size="sm" disabled={busy} onClick={() => onTransition(p, "SUBMITTED")}>
                      <Send data-icon="inline-start" />
                      <span>Ajukan</span>
                    </Button>
                  )}
                  {canApprove && p.status === "SUBMITTED" && (
                    <>
                      <Button size="sm" disabled={busy} onClick={() => onTransition(p, "APPROVED")}>
                        <CheckCircle2 data-icon="inline-start" />
                        <span>Setujui</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => onOpenNote(p, "DRAFT")}
                      >
                        <RotateCcw data-icon="inline-start" />
                        <span>Revisi</span>
                      </Button>
                    </>
                  )}
                  {editable && canStartOrComplete && p.status === "APPROVED" && (
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => onTransition(p, "IN_PROGRESS")}
                    >
                      <Play data-icon="inline-start" />
                      <span>Mulai</span>
                    </Button>
                  )}
                  {editable && canStartOrComplete && p.status === "IN_PROGRESS" && (
                    <Button size="sm" disabled={busy} onClick={() => onTransition(p, "COMPLETED")}>
                      <CheckCircle2 data-icon="inline-start" />
                      <span>Selesai</span>
                    </Button>
                  )}
                  {canApprove && p.status !== "COMPLETED" && p.status !== "CANCELLED" && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={busy}
                      onClick={() => onOpenNote(p, "CANCELLED")}
                      aria-label="Batalkan program kerja"
                      title="Batalkan program kerja"
                    >
                      <XCircle className="text-destructive" />
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
