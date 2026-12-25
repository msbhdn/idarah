import { Plus, Search, X } from "lucide-react";
import { useState } from "react";
import { HeadingSmall } from "@/components/heading-small";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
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
  const { busy, run } = useServerAction();

  const [searchQuery, setSearchQuery] = useState("");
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

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = programs.filter((p) => {
    if (periodFilter !== ALL_FILTER && p.boardPeriodId !== periodFilter) return false;
    if (deptFilter !== ALL_FILTER && p.departmentId !== deptFilter) return false;
    if (statusFilter !== ALL_FILTER && p.status !== statusFilter) return false;
    if (normalizedQuery) {
      const haystack = [p.title, p.description, p.targetOutput, p.departmentName, p.periodName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const totalBudget = filtered
    .filter((p) => p.status !== "CANCELLED")
    .reduce((acc, p) => acc + p.budgetAmount, 0);
  const totalRealized = filtered
    .filter((p) => p.status !== "CANCELLED")
    .reduce((acc, p) => acc + p.realizedAmount, 0);
  const isTotalOverBudget = totalBudget > 0 && totalRealized > totalBudget;
  const draftCount = filtered.filter((p) => p.status === "DRAFT").length;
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

  async function handleDirectTransition(p: WorkProgramItem, toStatus: WorkProgramStatus) {
    const res = await run(() => transitionWorkProgramFn({ data: { slug, id: p.id, toStatus } }), {
      fallbackError: "Gagal mengubah status program kerja.",
    });

    if (res.ok) {
      toast.add({
        type: "success",
        title: "Status program kerja diperbarui",
        description: `Program "${p.title}" sekarang berstatus ${WORK_PROGRAM_STATUS_LABELS[toStatus]}.`,
      });
      return;
    }

    toast.add({
      type: "error",
      title: "Gagal mengubah status program kerja",
      description: res.error,
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {isDepartmentScoped && !memberDepartmentId && (
        <Alert>
          Akun Koordinator Bidang Anda belum ditugaskan ke bidang mana pun. Hubungi Admin/Ketua
          untuk menetapkan bidang Anda di menu Pengurus &amp; Undangan.
        </Alert>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>Total Program Kerja</CardDescription>
            <CardTitle className="text-xl tabular-nums">{filtered.length} Proker</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-2 border-t pt-3 text-xs">
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Draf</span>
                <span className="text-sm font-semibold tabular-nums">{draftCount}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Diajukan</span>
                <span className="text-sm font-semibold tabular-nums">{submittedCount}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Berjalan / Selesai</span>
                <span className="text-sm font-semibold tabular-nums">{activeOrDoneCount}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Total Estimasi RAB</CardDescription>
            <CardTitle className="text-xl tabular-nums">{formatRupiah(totalBudget)}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-2 border-t pt-3 text-xs">
              <span className="text-muted-foreground">Realisasi</span>
              <span
                className={`text-sm font-semibold tabular-nums ${
                  isTotalOverBudget ? "text-destructive" : ""
                }`}
              >
                {formatRupiah(totalRealized)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <HeadingSmall
            title="Program Kerja (Proker) & RAB"
            description="Alur: Draf → Diajukan → Disetujui (Admin/Ketua) → Berjalan → Selesai"
          />
          {canCreate && activePeriods.length > 0 && activeDepartments.length > 0 && (
            <Button onClick={openCreate}>
              <Plus data-icon="inline-start" />
              <span>Tambah Proker</span>
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-2 @4xl:flex-row @4xl:items-center">
          <InputGroup className="w-full @4xl:w-auto @4xl:flex-1">
            <InputGroupAddon align="inline-start">
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              type="text"
              placeholder="Cari program kerja..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Cari program kerja"
            />
            {searchQuery && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  aria-label="Hapus pencarian"
                  onClick={() => setSearchQuery("")}
                >
                  <X />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center @4xl:shrink-0 @4xl:flex-nowrap">
            <Select
              items={periodFilterItems}
              value={periodFilter}
              onValueChange={(v) => {
                if (v) setPeriodFilter(v);
              }}
            >
              <SelectTrigger className="w-full sm:w-53">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>
                    <span className="max-w-full sm:max-w-53 whitespace-normal">Semua Periode</span>
                  </SelectItem>
                  {periods.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      <span className="max-w-full sm:max-w-53 whitespace-normal">{p.name}</span>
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
                <SelectTrigger className="w-full sm:w-53">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={ALL_FILTER}>
                      <span className="max-w-full sm:max-w-53 whitespace-normal">Semua Bidang</span>
                    </SelectItem>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        <span className="max-w-full sm:max-w-53 whitespace-normal">{d.name}</span>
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
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>
                    <span className="max-w-full sm:max-w-44 whitespace-normal">Semua Status</span>
                  </SelectItem>
                  {STATUS_LIST.map((s) => (
                    <SelectItem key={s} value={s}>
                      <span className="max-w-full sm:max-w-44 whitespace-normal">
                        {WORK_PROGRAM_STATUS_LABELS[s]}
                      </span>
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>

        <ScrollArea className="w-full rounded-xl border shadow-xs">
          <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
            {activePeriods.length === 0 || activeDepartments.length === 0 ? (
              <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
                <p className="text-sm">Belum siap membuat program kerja.</p>
                <p className="text-xs text-muted-foreground">
                  Pastikan sudah ada minimal 1 periode kepengurusan (Draf/Aktif) dan 1 bidang aktif
                  sebelum membuat Program Kerja.
                </p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
                <p className="text-sm">
                  {programs.length === 0
                    ? "Belum ada program kerja."
                    : "Tidak ada program kerja yang cocok."}
                </p>
                <p className="text-xs text-muted-foreground">
                  {programs.length === 0
                    ? "Tambahkan program kerja pertama untuk mulai menyusun rencana kegiatan dan RAB."
                    : "Ubah kata kunci pencarian atau filter periode, bidang, dan status untuk melihat program kerja lain."}
                </p>
              </div>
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
                onTransition={(p, toStatus) => void handleDirectTransition(p, toStatus)}
                onOpenNote={(program, toStatus) => setNoteDialog({ program, toStatus })}
              />
            )}
          </div>
          <ScrollBar orientation="horizontal" className="px-4" />
        </ScrollArea>
      </div>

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
