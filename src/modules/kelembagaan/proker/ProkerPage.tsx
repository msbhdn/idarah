import { Plus } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MosqueRole } from "@/db/schema/core";
import type { BoardPeriodStatus, WorkProgramStatus } from "@/db/schema/kelembagaan";
import { useServerAction } from "@/hooks/use-server-action";
import { formatRupiah } from "@/lib/format";
import type { WorkProgramItem } from "@/types/kelembagaan";
import { WORK_PROGRAM_STATUS_LABELS } from "../rules";
import { transitionWorkProgramFn } from "../server";
import { ProkerFormDialog } from "./ProkerFormDialog";
import { ProkerNoteDialog, type ProkerNoteTarget } from "./ProkerNoteDialog";
import { ProkerProgressDialog } from "./ProkerProgressDialog";
import { ProkerRabDialog } from "./ProkerRabDialog";
import { ProkerTable } from "./ProkerTable";

const ALL_FILTER = "ALL";
const STATUS_LIST: WorkProgramStatus[] = [
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
];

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
  const { busy, error, run } = useServerAction();

  const [periodFilter, setPeriodFilter] = useState<string>(ALL_FILTER);
  const [deptFilter, setDeptFilter] = useState<string>(ALL_FILTER);
  const [statusFilter, setStatusFilter] = useState<string>(ALL_FILTER);

  const [prokerOpen, setProkerOpen] = useState(false);
  const [editing, setEditing] = useState<WorkProgramItem | null>(null);
  const [progressTarget, setProgressTarget] = useState<WorkProgramItem | null>(null);
  const [noteDialog, setNoteDialog] = useState<ProkerNoteTarget | null>(null);
  const [rabProgramId, setRabProgramId] = useState<string | null>(null);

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

  const canManageProgram = (p: WorkProgramItem) =>
    canEditAny || (canEditOwn && memberDepartmentId === p.departmentId);
  const canStartOrComplete = role === "ADMIN_KETUA" || role === "KOORDINATOR_BIDANG";

  const filtered = programs.filter((p) => {
    if (periodFilter !== ALL_FILTER && p.boardPeriodId !== periodFilter) return false;
    if (deptFilter !== ALL_FILTER && p.departmentId !== deptFilter) return false;
    if (statusFilter !== ALL_FILTER && p.status !== statusFilter) return false;
    return true;
  });

  const totalBudget = filtered
    .filter((p) => p.status !== "CANCELLED")
    .reduce((acc, p) => acc + p.budgetAmount, 0);
  const totalRealized = filtered
    .filter((p) => p.status !== "CANCELLED")
    .reduce((acc, p) => acc + p.realizedAmount, 0);
  const isTotalOverBudget = totalBudget > 0 && totalRealized > totalBudget;
  const submittedCount = filtered.filter((p) => p.status === "SUBMITTED").length;
  const activeOrDoneCount = filtered.filter(
    (p) => p.status === "IN_PROGRESS" || p.status === "COMPLETED"
  ).length;

  function openCreate() {
    setEditing(null);
    setProkerOpen(true);
  }

  function openEdit(p: WorkProgramItem) {
    setEditing(p);
    setProkerOpen(true);
  }

  function handleDirectTransition(p: WorkProgramItem, toStatus: WorkProgramStatus) {
    void run(() => transitionWorkProgramFn({ data: { slug, id: p.id, toStatus } }), {
      fallbackError: "Gagal mengubah status program kerja.",
    });
  }

  return (
    <div className="flex flex-col gap-4">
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
            <p
              className={`text-xs ${
                isTotalOverBudget ? "font-medium text-destructive" : "text-muted-foreground"
              }`}
            >
              Realisasi: {formatRupiah(totalRealized)}
            </p>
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
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>Program Kerja (Proker) &amp; RAB</CardTitle>
            <CardDescription>
              Alur: Draf → Diajukan → Disetujui (Admin/Ketua) → Berjalan → Selesai.
            </CardDescription>
          </div>
          {canCreate && activePeriods.length > 0 && activeDepartments.length > 0 && (
            <Button size="sm" onClick={openCreate}>
              <Plus data-icon="inline-start" />
              <span>Tambah Proker</span>
            </Button>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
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
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>Semua Periode</SelectItem>
                  {periods.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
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
                  <SelectGroup>
                    <SelectItem value={ALL_FILTER}>Semua Bidang</SelectItem>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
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
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>Semua Status</SelectItem>
                  {STATUS_LIST.map((s) => (
                    <SelectItem key={s} value={s}>
                      {WORK_PROGRAM_STATUS_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectGroup>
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
            <ProkerTable
              programs={filtered}
              canApprove={canApprove}
              canStartOrComplete={canStartOrComplete}
              canManageProgram={canManageProgram}
              busy={busy}
              onOpenRab={(p) => setRabProgramId(p.id)}
              onEdit={openEdit}
              onOpenProgress={setProgressTarget}
              onTransition={handleDirectTransition}
              onOpenNote={(program, toStatus) => setNoteDialog({ program, toStatus })}
            />
          )}
        </CardContent>
      </Card>

      <ProkerFormDialog
        open={prokerOpen}
        onOpenChange={setProkerOpen}
        slug={slug}
        editing={editing}
        activePeriods={activePeriods}
        activeDepartments={activeDepartments}
        isDepartmentScoped={isDepartmentScoped}
        memberDepartmentId={memberDepartmentId}
      />

      <ProkerProgressDialog
        program={progressTarget}
        slug={slug}
        onClose={() => setProgressTarget(null)}
      />

      <ProkerNoteDialog target={noteDialog} slug={slug} onClose={() => setNoteDialog(null)} />

      <ProkerRabDialog
        slug={slug}
        program={rabProgram}
        canManage={rabProgram ? canManageProgram(rabProgram) : false}
        onClose={() => setRabProgramId(null)}
      />
    </div>
  );
}
