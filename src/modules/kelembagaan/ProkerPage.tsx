import { useRouter } from "@tanstack/react-router";
import {
  CheckCircle2,
  ListChecks,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import type { MosqueRole } from "@/db/schema/core";
import type { BoardPeriodStatus, WorkProgramStatus } from "@/db/schema/kelembagaan";
import {
  canEditWorkProgramDetails,
  canUpdateWorkProgramProgress,
  formatRupiah,
  WORK_PROGRAM_STATUS_LABELS,
} from "./rules";
import {
  createWorkProgramFn,
  deleteBudgetItemFn,
  transitionWorkProgramFn,
  updateWorkProgramFn,
  upsertBudgetItemFn,
} from "./server";

export interface BudgetItem {
  id: string;
  workProgramId: string;
  label: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  notes: string | null;
}

export interface WorkProgramItem {
  id: string;
  boardPeriodId: string;
  periodName: string;
  periodStatus: BoardPeriodStatus;
  departmentId: string;
  departmentName: string;
  title: string;
  description: string | null;
  targetOutput: string | null;
  startDate: string | null;
  endDate: string | null;
  budgetAmount: number;
  progressPct: number;
  status: WorkProgramStatus;
  revisionNote: string | null;
  isPublic: boolean;
  createdByName: string | null;
  approvedByName: string | null;
  budgetItems: BudgetItem[];
}

const ALL_FILTER = "ALL";
const STATUS_LIST: WorkProgramStatus[] = [
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
];

function statusVariant(
  status: WorkProgramStatus
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "COMPLETED" || status === "APPROVED") return "default";
  if (status === "IN_PROGRESS" || status === "SUBMITTED") return "secondary";
  if (status === "CANCELLED") return "destructive";
  return "outline";
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y ?? 2000, (m ?? 1) - 1, d ?? 1)).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function ProkerPage({
  slug,
  role,
  canCreate,
  canApprove,
  canEditAny,
  canEditOwn,
  isDepartmentScoped,
  memberDepartmentId,
  periods,
  departments,
  programs,
}: {
  slug?: string;
  role: MosqueRole;
  canCreate: boolean;
  canApprove: boolean;
  canEditAny: boolean;
  canEditOwn: boolean;
  isDepartmentScoped: boolean;
  memberDepartmentId: string | null;
  periods: Array<{ id: string; name: string; status: BoardPeriodStatus }>;
  departments: Array<{ id: string; name: string; isActive: boolean }>;
  programs: WorkProgramItem[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [periodFilter, setPeriodFilter] = useState<string>(ALL_FILTER);
  const [deptFilter, setDeptFilter] = useState<string>(ALL_FILTER);
  const [statusFilter, setStatusFilter] = useState<string>(ALL_FILTER);

  // Create/Edit Proker dialog
  const [prokerOpen, setProkerOpen] = useState(false);
  const [editing, setEditing] = useState<WorkProgramItem | null>(null);
  const [formPeriodId, setFormPeriodId] = useState("");
  const [formDeptId, setFormDeptId] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formTarget, setFormTarget] = useState("");
  const [formStart, setFormStart] = useState("");
  const [formEnd, setFormEnd] = useState("");
  const [formBudget, setFormBudget] = useState(0);
  const [formIsPublic, setFormIsPublic] = useState(true);

  // Progress dialog
  const [progressTarget, setProgressTarget] = useState<WorkProgramItem | null>(null);
  const [progressVal, setProgressVal] = useState(0);
  const [progressPublic, setProgressPublic] = useState(true);

  // Note-required transition dialog (revision or cancel)
  const [noteDialog, setNoteDialog] = useState<{
    program: WorkProgramItem;
    toStatus: "DRAFT" | "CANCELLED";
  } | null>(null);
  const [transitionNote, setTransitionNote] = useState("");

  // RAB dialog
  const [rabProgramId, setRabProgramId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<BudgetItem | null>(null);
  const [itemLabel, setItemLabel] = useState("");
  const [itemQty, setItemQty] = useState(1);
  const [itemUnit, setItemUnit] = useState("paket");
  const [itemPrice, setItemPrice] = useState(0);
  const [itemNotes, setItemNotes] = useState("");

  const rabProgram = rabProgramId ? (programs.find((p) => p.id === rabProgramId) ?? null) : null;
  const activePeriods = periods.filter((p) => p.status !== "ARCHIVED");
  const activeDepartments = departments.filter((d) => d.isActive);

  const periodFilterItems: Record<string, string> = {
    [ALL_FILTER]: "Semua Periode",
    ...Object.fromEntries(periods.map((p) => [p.id, p.name])),
  };
  const deptFilterItems: Record<string, string> = {
    [ALL_FILTER]: "Semua Bidang",
    ...Object.fromEntries(departments.map((d) => [d.id, d.name])),
  };
  const statusFilterItems: Record<string, string> = {
    [ALL_FILTER]: "Semua Status",
    ...WORK_PROGRAM_STATUS_LABELS,
  };
  const formPeriodItems: Record<string, string> = Object.fromEntries(
    activePeriods.map((p) => [p.id, p.name])
  );
  const formDeptItems: Record<string, string> = Object.fromEntries(
    activeDepartments.map((d) => [d.id, d.name])
  );

  const canManageProgram = (p: WorkProgramItem) =>
    canEditAny || (canEditOwn && memberDepartmentId === p.departmentId);

  const filtered = programs.filter((p) => {
    if (periodFilter !== ALL_FILTER && p.boardPeriodId !== periodFilter) return false;
    if (deptFilter !== ALL_FILTER && p.departmentId !== deptFilter) return false;
    if (statusFilter !== ALL_FILTER && p.status !== statusFilter) return false;
    return true;
  });

  const totalBudget = filtered
    .filter((p) => p.status !== "CANCELLED")
    .reduce((acc, p) => acc + p.budgetAmount, 0);
  const submittedCount = filtered.filter((p) => p.status === "SUBMITTED").length;
  const activeOrDoneCount = filtered.filter(
    (p) => p.status === "IN_PROGRESS" || p.status === "COMPLETED"
  ).length;

  function openCreate() {
    setEditing(null);
    setFormPeriodId(activePeriods[0]?.id ?? "");
    setFormDeptId(
      isDepartmentScoped && memberDepartmentId
        ? memberDepartmentId
        : (activeDepartments[0]?.id ?? "")
    );
    setFormTitle("");
    setFormDesc("");
    setFormTarget("");
    setFormStart("");
    setFormEnd("");
    setFormBudget(0);
    setFormIsPublic(true);
    setError(null);
    setProkerOpen(true);
  }

  function openEdit(p: WorkProgramItem) {
    setEditing(p);
    setFormPeriodId(p.boardPeriodId);
    setFormDeptId(p.departmentId);
    setFormTitle(p.title);
    setFormDesc(p.description ?? "");
    setFormTarget(p.targetOutput ?? "");
    setFormStart(p.startDate ?? "");
    setFormEnd(p.endDate ?? "");
    setFormBudget(p.budgetAmount);
    setFormIsPublic(p.isPublic);
    setError(null);
    setProkerOpen(true);
  }

  async function handleSaveProker(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (editing) {
        await updateWorkProgramFn({
          data: {
            slug,
            id: editing.id,
            departmentId: formDeptId,
            title: formTitle,
            description: formDesc || null,
            targetOutput: formTarget || null,
            startDate: formStart || null,
            endDate: formEnd || null,
            ...(editing.budgetItems.length === 0 ? { budgetAmount: formBudget } : {}),
            isPublic: formIsPublic,
          },
        });
      } else {
        await createWorkProgramFn({
          data: {
            slug,
            boardPeriodId: formPeriodId,
            departmentId: formDeptId,
            title: formTitle,
            description: formDesc || null,
            targetOutput: formTarget || null,
            startDate: formStart || null,
            endDate: formEnd || null,
            budgetAmount: formBudget,
            isPublic: formIsPublic,
          },
        });
      }
      setProkerOpen(false);
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan program kerja.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDirectTransition(p: WorkProgramItem, toStatus: WorkProgramStatus) {
    setError(null);
    setBusy(true);
    try {
      await transitionWorkProgramFn({ data: { slug, id: p.id, toStatus } });
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status program kerja.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitNoteTransition(e: FormEvent) {
    e.preventDefault();
    if (!noteDialog) return;
    setError(null);
    setBusy(true);
    try {
      await transitionWorkProgramFn({
        data: {
          slug,
          id: noteDialog.program.id,
          toStatus: noteDialog.toStatus,
          note: transitionNote,
        },
      });
      setNoteDialog(null);
      setTransitionNote("");
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status program kerja.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveProgress(e: FormEvent) {
    e.preventDefault();
    if (!progressTarget) return;
    setError(null);
    setBusy(true);
    try {
      await updateWorkProgramFn({
        data: {
          slug,
          id: progressTarget.id,
          progressPct: progressVal,
          isPublic: progressPublic,
        },
      });
      setProgressTarget(null);
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui progres.");
    } finally {
      setBusy(false);
    }
  }

  function resetItemForm() {
    setEditingItem(null);
    setItemLabel("");
    setItemQty(1);
    setItemUnit("paket");
    setItemPrice(0);
    setItemNotes("");
  }

  async function handleSaveBudgetItem(e: FormEvent) {
    e.preventDefault();
    if (!rabProgram) return;
    setError(null);
    setBusy(true);
    try {
      await upsertBudgetItemFn({
        data: {
          slug,
          id: editingItem?.id,
          workProgramId: rabProgram.id,
          label: itemLabel,
          quantity: itemQty,
          unit: itemUnit,
          unitPrice: itemPrice,
          notes: itemNotes || null,
        },
      });
      resetItemForm();
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan item RAB.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteBudgetItem(programId: string, itemId: string) {
    setError(null);
    setBusy(true);
    try {
      await deleteBudgetItemFn({ data: { slug, workProgramId: programId, itemId } });
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus item RAB.");
    } finally {
      setBusy(false);
    }
  }

  const canStartOrComplete = role === "ADMIN_KETUA" || role === "KOORDINATOR_BIDANG";

  return (
    <div className="space-y-4">
      {error && <Alert variant="destructive">{error}</Alert>}

      {isDepartmentScoped && !memberDepartmentId && (
        <Alert>
          Akun Koordinator Bidang Anda belum ditugaskan ke bidang mana pun. Hubungi Admin/Ketua
          untuk menetapkan bidang Anda di menu Pengurus &amp; Undangan.
        </Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Program Kerja</CardDescription>
            <CardTitle className="text-2xl">{filtered.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Estimasi RAB</CardDescription>
            <CardTitle className="text-xl">{formatRupiah(totalBudget)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Menunggu Persetujuan</CardDescription>
            <CardTitle className="text-2xl">{submittedCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Berjalan / Selesai</CardDescription>
            <CardTitle className="text-2xl">{activeOrDoneCount}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <CardTitle>Program Kerja (Proker) &amp; RAB</CardTitle>
            <CardDescription>
              Alur: Draf → Diajukan → Disetujui (Admin/Ketua) → Berjalan → Selesai.
            </CardDescription>
          </div>
          {canCreate && activePeriods.length > 0 && activeDepartments.length > 0 && (
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              <span>Tambah Proker</span>
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Select
              items={periodFilterItems}
              value={periodFilter}
              onValueChange={(v) => {
                if (v) setPeriodFilter(v);
              }}
            >
              <SelectTrigger size="sm" className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_FILTER}>Semua Periode</SelectItem>
                {periods.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!isDepartmentScoped && (
              <Select
                items={deptFilterItems}
                value={deptFilter}
                onValueChange={(v) => {
                  if (v) setDeptFilter(v);
                }}
              >
                <SelectTrigger size="sm" className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_FILTER}>Semua Bidang</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Select
              items={statusFilterItems}
              value={statusFilter}
              onValueChange={(v) => {
                if (v) setStatusFilter(v);
              }}
            >
              <SelectTrigger size="sm" className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_FILTER}>Semua Status</SelectItem>
                {STATUS_LIST.map((s) => (
                  <SelectItem key={s} value={s}>
                    {WORK_PROGRAM_STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {activePeriods.length === 0 || activeDepartments.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Pastikan sudah ada minimal 1 periode kepengurusan (Draf/Aktif) dan 1 bidang aktif
              sebelum membuat Program Kerja.
            </p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada program kerja yang cocok.</p>
          ) : (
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
                {filtered.map((p) => {
                  const editable = canManageProgram(p);
                  return (
                    <TableRow key={p.id}>
                      <TableCell className="max-w-xs">
                        <div className="font-medium">{p.title}</div>
                        {(p.startDate || p.endDate) && (
                          <div className="text-xs text-muted-foreground">
                            {formatDate(p.startDate)}
                            {p.endDate ? ` – ${formatDate(p.endDate)}` : ""}
                          </div>
                        )}
                        {p.revisionNote && (
                          <div className="text-xs text-destructive mt-1 whitespace-normal">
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
                      </TableCell>
                      <TableCell className="min-w-28">
                        <div className="flex items-center gap-2 text-xs">
                          <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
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
                          {p.isPublic && (
                            <span className="text-[10px] text-muted-foreground">Publik</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-wrap justify-end gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              resetItemForm();
                              setRabProgramId(p.id);
                            }}
                            title="Rincian RAB"
                          >
                            <ListChecks className="h-3.5 w-3.5" />
                            <span>RAB</span>
                          </Button>
                          {editable && canEditWorkProgramDetails(p.status) && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => openEdit(p)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {editable && canUpdateWorkProgramProgress(p.status) && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => {
                                setProgressTarget(p);
                                setProgressVal(p.progressPct);
                                setProgressPublic(p.isPublic);
                              }}
                            >
                              Progres
                            </Button>
                          )}
                          {editable && canStartOrComplete && p.status === "DRAFT" && (
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() => handleDirectTransition(p, "SUBMITTED")}
                            >
                              <Send className="h-3.5 w-3.5" />
                              <span>Ajukan</span>
                            </Button>
                          )}
                          {canApprove && p.status === "SUBMITTED" && (
                            <>
                              <Button
                                size="sm"
                                disabled={busy}
                                onClick={() => handleDirectTransition(p, "APPROVED")}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Setujui</span>
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={busy}
                                onClick={() => {
                                  setTransitionNote("");
                                  setNoteDialog({ program: p, toStatus: "DRAFT" });
                                }}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>Revisi</span>
                              </Button>
                            </>
                          )}
                          {editable && canStartOrComplete && p.status === "APPROVED" && (
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() => handleDirectTransition(p, "IN_PROGRESS")}
                            >
                              <Play className="h-3.5 w-3.5" />
                              <span>Mulai</span>
                            </Button>
                          )}
                          {editable && canStartOrComplete && p.status === "IN_PROGRESS" && (
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() => handleDirectTransition(p, "COMPLETED")}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Selesai</span>
                            </Button>
                          )}
                          {canApprove && p.status !== "COMPLETED" && p.status !== "CANCELLED" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              onClick={() => {
                                setTransitionNote("");
                                setNoteDialog({ program: p, toStatus: "CANCELLED" });
                              }}
                              title="Batalkan program kerja"
                            >
                              <XCircle className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialog Tambah/Edit Proker */}
      <Dialog open={prokerOpen} onOpenChange={setProkerOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Program Kerja" : "Tambah Program Kerja"}</DialogTitle>
            <DialogDescription>
              Program baru dibuat sebagai Draf. Rincian item RAB dapat ditambahkan setelah disimpan.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveProker} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prk-per">Periode</Label>
                <Select
                  disabled={Boolean(editing)}
                  items={formPeriodItems}
                  value={formPeriodId}
                  onValueChange={(v) => {
                    if (v) setFormPeriodId(v);
                  }}
                >
                  <SelectTrigger id="prk-per" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {activePeriods.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prk-dept">Bidang</Label>
                <Select
                  disabled={isDepartmentScoped}
                  items={formDeptItems}
                  value={formDeptId}
                  onValueChange={(v) => {
                    if (v) setFormDeptId(v);
                  }}
                >
                  <SelectTrigger id="prk-dept" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {activeDepartments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prk-title">Judul Program Kerja</Label>
              <Input
                id="prk-title"
                required
                placeholder="Pesantren Kilat Ramadhan 1448H"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prk-desc">Deskripsi</Label>
              <Textarea
                id="prk-desc"
                rows={2}
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prk-target">Target / Output (Opsional)</Label>
              <Input
                id="prk-target"
                placeholder="100 peserta remaja & laporan kegiatan"
                value={formTarget}
                onChange={(e) => setFormTarget(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prk-start">Mulai</Label>
                <Input
                  id="prk-start"
                  type="date"
                  value={formStart}
                  onChange={(e) => setFormStart(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prk-end">Selesai</Label>
                <Input
                  id="prk-end"
                  type="date"
                  value={formEnd}
                  onChange={(e) => setFormEnd(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prk-budget">Estimasi Anggaran / RAB (Rp)</Label>
              <Input
                id="prk-budget"
                type="number"
                min={0}
                step={1}
                disabled={Boolean(editing && editing.budgetItems.length > 0)}
                value={formBudget}
                onChange={(e) => setFormBudget(Number(e.target.value) || 0)}
              />
              {editing && editing.budgetItems.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Dihitung otomatis dari rincian item RAB.
                </p>
              )}
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={formIsPublic}
                onChange={(e) => setFormIsPublic(e.target.checked)}
                className="h-4 w-4 rounded border-input"
              />
              <span>Tampilkan program ini di Halaman Publik Transparan</span>
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setProkerOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Menyimpan..." : "Simpan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Progres */}
      <Dialog
        open={progressTarget !== null}
        onOpenChange={(open) => {
          if (!open) setProgressTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Perbarui Progres</DialogTitle>
            <DialogDescription>{progressTarget?.title}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveProgress} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="prg-pct">Persentase Progres ({progressVal}%)</Label>
              <Input
                id="prg-pct"
                type="number"
                min={0}
                max={100}
                required
                value={progressVal}
                onChange={(e) =>
                  setProgressVal(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                }
              />
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={progressPublic}
                onChange={(e) => setProgressPublic(e.target.checked)}
                className="h-4 w-4 rounded border-input"
              />
              <span>Tampilkan di Halaman Publik Transparan</span>
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setProgressTarget(null)}>
                Batal
              </Button>
              <Button type="submit" disabled={busy}>
                Simpan Progres
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Revisi / Pembatalan */}
      <Dialog
        open={noteDialog !== null}
        onOpenChange={(open) => {
          if (!open) setNoteDialog(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {noteDialog?.toStatus === "DRAFT" ? "Kembalikan untuk Revisi" : "Batalkan Program"}
            </DialogTitle>
            <DialogDescription>{noteDialog?.program.title}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitNoteTransition} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="trn-note">
                {noteDialog?.toStatus === "DRAFT" ? "Catatan Revisi" : "Alasan Pembatalan"}
              </Label>
              <Textarea
                id="trn-note"
                required
                rows={3}
                value={transitionNote}
                onChange={(e) => setTransitionNote(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setNoteDialog(null)}>
                Batal
              </Button>
              <Button
                type="submit"
                variant={noteDialog?.toStatus === "CANCELLED" ? "destructive" : "default"}
                disabled={busy}
              >
                {noteDialog?.toStatus === "DRAFT" ? "Kirim Revisi" : "Batalkan Program"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Rincian RAB */}
      <Dialog
        open={rabProgram !== null}
        onOpenChange={(open) => {
          if (!open) setRabProgramId(null);
        }}
      >
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Rincian RAB — {rabProgram?.title}</DialogTitle>
            <DialogDescription>
              Total estimasi: <strong>{formatRupiah(rabProgram?.budgetAmount ?? 0)}</strong>
              {rabProgram?.status !== "DRAFT" && " · Rincian terkunci karena status bukan Draf."}
            </DialogDescription>
          </DialogHeader>

          {rabProgram && (
            <div className="space-y-4">
              {rabProgram.budgetItems.length === 0 ? (
                <p className="text-sm text-muted-foreground">Belum ada item rincian RAB.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Uraian</TableHead>
                      <TableHead>Vol</TableHead>
                      <TableHead>Harga Satuan</TableHead>
                      <TableHead>Subtotal</TableHead>
                      {canManageProgram(rabProgram) &&
                        canEditWorkProgramDetails(rabProgram.status) && (
                          <TableHead className="text-right">Aksi</TableHead>
                        )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rabProgram.budgetItems.map((it) => (
                      <TableRow key={it.id}>
                        <TableCell>
                          <div className="font-medium text-xs">{it.label}</div>
                          {it.notes && (
                            <div className="text-[11px] text-muted-foreground">{it.notes}</div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          {it.quantity} {it.unit}
                        </TableCell>
                        <TableCell className="text-xs">{formatRupiah(it.unitPrice)}</TableCell>
                        <TableCell className="text-xs font-medium">
                          {formatRupiah(it.totalPrice)}
                        </TableCell>
                        {canManageProgram(rabProgram) &&
                          canEditWorkProgramDetails(rabProgram.status) && (
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => {
                                    setEditingItem(it);
                                    setItemLabel(it.label);
                                    setItemQty(it.quantity);
                                    setItemUnit(it.unit);
                                    setItemPrice(it.unitPrice);
                                    setItemNotes(it.notes ?? "");
                                  }}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  disabled={busy}
                                  onClick={() => handleDeleteBudgetItem(rabProgram.id, it.id)}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                                </Button>
                              </div>
                            </TableCell>
                          )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              {canManageProgram(rabProgram) && canEditWorkProgramDetails(rabProgram.status) && (
                <form onSubmit={handleSaveBudgetItem} className="space-y-3 border-t pt-4">
                  <div className="font-medium text-sm">
                    {editingItem ? "Edit Item RAB" : "Tambah Item RAB"}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rab-label">Uraian Item</Label>
                    <Input
                      id="rab-label"
                      required
                      placeholder="Konsumsi peserta"
                      value={itemLabel}
                      onChange={(e) => setItemLabel(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="rab-qty">Jumlah</Label>
                      <Input
                        id="rab-qty"
                        type="number"
                        min={1}
                        step={1}
                        required
                        value={itemQty}
                        onChange={(e) => setItemQty(Math.max(1, Number(e.target.value) || 1))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="rab-unit">Satuan</Label>
                      <Input
                        id="rab-unit"
                        required
                        placeholder="box / orang / paket"
                        value={itemUnit}
                        onChange={(e) => setItemUnit(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="rab-price">Harga Satuan (Rp)</Label>
                      <Input
                        id="rab-price"
                        type="number"
                        min={0}
                        step={1}
                        required
                        value={itemPrice}
                        onChange={(e) => setItemPrice(Math.max(0, Number(e.target.value) || 0))}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rab-notes">Catatan (Opsional)</Label>
                    <Input
                      id="rab-notes"
                      value={itemNotes}
                      onChange={(e) => setItemNotes(e.target.value)}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-muted-foreground">
                      Subtotal item: <strong>{formatRupiah(itemQty * itemPrice)}</strong>
                    </span>
                    <div className="flex gap-2">
                      {editingItem && (
                        <Button type="button" variant="outline" size="sm" onClick={resetItemForm}>
                          Batal Edit
                        </Button>
                      )}
                      <Button type="submit" size="sm" disabled={busy}>
                        {editingItem ? "Perbarui Item" : "Tambah Item"}
                      </Button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
