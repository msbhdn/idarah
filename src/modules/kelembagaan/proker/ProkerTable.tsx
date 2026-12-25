import {
  CheckCircle2,
  Info,
  ListChecks,
  MoreHorizontal,
  Pencil,
  Play,
  RotateCcw,
  Send,
  SlidersHorizontal,
  XCircle,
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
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
          <TableHead className="min-w-56">Program Kerja</TableHead>
          <TableHead className="min-w-40">Bidang &amp; Periode</TableHead>
          <TableHead className="min-w-48">Estimasi RAB</TableHead>
          <TableHead className="min-w-34">
            <div className="inline-flex items-center gap-1">
              <span>Progres</span>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      className="inline-flex rounded-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      aria-label="Informasi kolom progres"
                    />
                  }
                >
                  <Info className="size-3.5" />
                </TooltipTrigger>
                <TooltipContent>
                  Kemajuan pelaksanaan kegiatan (diisi manual, terpisah dari realisasi serapan
                  anggaran RAB).
                </TooltipContent>
              </Tooltip>
            </div>
          </TableHead>
          <TableHead className="w-20">Status</TableHead>
          <TableHead className="w-16 text-right">Aksi</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {programs.map((p) => {
          const editable = canManageProgram(p);
          const canEditDetails = editable && canEditWorkProgramDetails(p.status);
          const canUpdateProgress = editable && canUpdateWorkProgramProgress(p.status);
          const canSubmit = editable && canStartOrComplete && p.status === "DRAFT";
          const canApproveSubmitted = canApprove && p.status === "SUBMITTED";
          const canStart = editable && canStartOrComplete && p.status === "APPROVED";
          const canComplete = editable && canStartOrComplete && p.status === "IN_PROGRESS";
          const hasWorkflowActions = canSubmit || canApproveSubmitted || canStart || canComplete;
          const canCancel = canApprove && p.status !== "COMPLETED" && p.status !== "CANCELLED";
          return (
            <TableRow key={p.id}>
              <TableCell className="max-w-xs whitespace-normal">
                <div className="font-medium">{p.title}</div>
                {(p.startDate || p.endDate) && (
                  <div className="text-xs text-muted-foreground">
                    {formatDate(p.startDate, "")}
                    {p.endDate ? ` - ${formatDate(p.endDate, "")}` : ""}
                  </div>
                )}
                {p.revisionNote && (
                  <div className="mt-1 text-xs text-destructive">Catatan: {p.revisionNote}</div>
                )}
              </TableCell>
              <TableCell className="max-w-40 whitespace-normal">
                <div className="font-medium">{p.departmentName}</div>
                <div className="text-xs text-muted-foreground">{p.periodName}</div>
              </TableCell>
              <TableCell>
                <div className="font-medium tabular-nums">{formatRupiah(p.budgetAmount)}</div>
                <div className="text-xs text-muted-foreground">{p.budgetItems.length} item RAB</div>
                {(() => {
                  const absorptionPct =
                    p.budgetAmount > 0
                      ? Math.round((p.realizedAmount / p.budgetAmount) * 100)
                      : null;
                  const isOverBudget = p.budgetAmount > 0 && p.realizedAmount > p.budgetAmount;
                  return (
                    <div className="mt-1 flex flex-wrap items-center gap-1 text-xs">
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
              <TableCell className="min-w-32">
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
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        disabled={busy}
                        aria-label={`Aksi untuk ${p.title}`}
                      />
                    }
                  >
                    <MoreHorizontal />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuGroup>
                      <DropdownMenuItem onClick={() => onOpenRab(p)}>
                        <ListChecks />
                        <span>Rincian RAB</span>
                      </DropdownMenuItem>
                      {canEditDetails && (
                        <DropdownMenuItem onClick={() => onEdit(p)}>
                          <Pencil />
                          <span>Edit Program</span>
                        </DropdownMenuItem>
                      )}
                      {canUpdateProgress && (
                        <DropdownMenuItem onClick={() => onOpenProgress(p)}>
                          <SlidersHorizontal />
                          <span>Perbarui Progres</span>
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuGroup>
                    {hasWorkflowActions && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuGroup>
                          {canSubmit && (
                            <DropdownMenuItem onClick={() => onTransition(p, "SUBMITTED")}>
                              <Send />
                              <span>Ajukan</span>
                            </DropdownMenuItem>
                          )}
                          {canApproveSubmitted && (
                            <>
                              <DropdownMenuItem onClick={() => onTransition(p, "APPROVED")}>
                                <CheckCircle2 />
                                <span>Setujui</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => onOpenNote(p, "DRAFT")}>
                                <RotateCcw />
                                <span>Kembalikan Revisi</span>
                              </DropdownMenuItem>
                            </>
                          )}
                          {canStart && (
                            <DropdownMenuItem onClick={() => onTransition(p, "IN_PROGRESS")}>
                              <Play />
                              <span>Mulai Pelaksanaan</span>
                            </DropdownMenuItem>
                          )}
                          {canComplete && (
                            <DropdownMenuItem onClick={() => onTransition(p, "COMPLETED")}>
                              <CheckCircle2 />
                              <span>Tandai Selesai</span>
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuGroup>
                      </>
                    )}
                    {canCancel && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuGroup>
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => onOpenNote(p, "CANCELLED")}
                          >
                            <XCircle />
                            <span>Batalkan Program</span>
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
