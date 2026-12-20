import { useRouter } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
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
import type { BoardPeriodStatus } from "@/db/schema/kelembagaan";
import { BOARD_PERIOD_STATUS_LABELS } from "./rules";
import {
  createCommitteePositionFn,
  createDepartmentFn,
  deleteCommitteePositionFn,
  updateCommitteePositionFn,
  updateDepartmentFn,
} from "./server";

export interface DepartmentItem {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  tupoksi: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface PeriodOption {
  id: string;
  name: string;
  status: BoardPeriodStatus;
  startDate: string;
  endDate: string;
}

export interface CommitteePositionItem {
  id: string;
  boardPeriodId: string;
  departmentId: string | null;
  departmentName: string | null;
  userId: string | null;
  linkedUserName: string | null;
  linkedUserEmail: string | null;
  fullName: string;
  positionTitle: string;
  phone: string | null;
  isPublic: boolean;
  sortOrder: number;
}

export interface ActiveMemberOption {
  userId: string;
  name: string;
  email: string;
}

const NONE_VALUE = "__NONE__";

export function StrukturPage({
  slug,
  canEdit,
  departments,
  periods,
  selectedPeriodId,
  positions,
  activeMembers,
}: {
  slug?: string;
  canEdit: boolean;
  departments: DepartmentItem[];
  periods: PeriodOption[];
  selectedPeriodId: string | null;
  positions: CommitteePositionItem[];
  activeMembers: ActiveMemberOption[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Department dialog state
  const [deptOpen, setDeptOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<DepartmentItem | null>(null);
  const [deptName, setDeptName] = useState("");
  const [deptCode, setDeptCode] = useState("");
  const [deptDesc, setDeptDesc] = useState("");
  const [deptTupoksi, setDeptTupoksi] = useState("");
  const [deptSort, setDeptSort] = useState(0);
  const [deptActive, setDeptActive] = useState(true);

  // Position dialog state
  const [posOpen, setPosOpen] = useState(false);
  const [editingPos, setEditingPos] = useState<CommitteePositionItem | null>(null);
  const [posTitle, setPosTitle] = useState("");
  const [posFullName, setPosFullName] = useState("");
  const [posDeptId, setPosDeptId] = useState<string>(NONE_VALUE);
  const [posUserId, setPosUserId] = useState<string>(NONE_VALUE);
  const [posPhone, setPosPhone] = useState("");
  const [posIsPublic, setPosIsPublic] = useState(true);
  const [posSort, setPosSort] = useState(0);

  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId) ?? null;
  const canEditSelectedPeriod =
    canEdit && selectedPeriod !== null && selectedPeriod.status !== "ARCHIVED";

  const periodItems: Record<string, string> = Object.fromEntries(
    periods.map((p) => [p.id, `${p.name} (${BOARD_PERIOD_STATUS_LABELS[p.status]})`])
  );
  const posDeptItems: Record<string, string> = {
    [NONE_VALUE]: "Pengurus Inti (tanpa bidang)",
    ...Object.fromEntries(departments.filter((d) => d.isActive).map((d) => [d.id, d.name])),
  };
  const posUserItems: Record<string, string> = {
    [NONE_VALUE]: "Tidak ditautkan",
    ...Object.fromEntries(activeMembers.map((m) => [m.userId, `${m.name} (${m.email})`])),
  };

  function openCreateDept() {
    setEditingDept(null);
    setDeptName("");
    setDeptCode("");
    setDeptDesc("");
    setDeptTupoksi("");
    setDeptSort(departments.length);
    setDeptActive(true);
    setError(null);
    setDeptOpen(true);
  }

  function openEditDept(d: DepartmentItem) {
    setEditingDept(d);
    setDeptName(d.name);
    setDeptCode(d.code ?? "");
    setDeptDesc(d.description ?? "");
    setDeptTupoksi(d.tupoksi ?? "");
    setDeptSort(d.sortOrder);
    setDeptActive(d.isActive);
    setError(null);
    setDeptOpen(true);
  }

  async function handleSaveDept(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const payload = {
        slug,
        name: deptName,
        code: deptCode || null,
        description: deptDesc || null,
        tupoksi: deptTupoksi || null,
        sortOrder: deptSort,
      };
      if (editingDept) {
        await updateDepartmentFn({
          data: { ...payload, id: editingDept.id, isActive: deptActive },
        });
      } else {
        await createDepartmentFn({ data: payload });
      }
      setDeptOpen(false);
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan bidang.");
    } finally {
      setBusy(false);
    }
  }

  function openCreatePos() {
    setEditingPos(null);
    setPosTitle("");
    setPosFullName("");
    setPosDeptId(NONE_VALUE);
    setPosUserId(NONE_VALUE);
    setPosPhone("");
    setPosIsPublic(true);
    setPosSort(positions.length);
    setError(null);
    setPosOpen(true);
  }

  function openEditPos(p: CommitteePositionItem) {
    setEditingPos(p);
    setPosTitle(p.positionTitle);
    setPosFullName(p.fullName);
    setPosDeptId(p.departmentId ?? NONE_VALUE);
    setPosUserId(p.userId ?? NONE_VALUE);
    setPosPhone(p.phone ?? "");
    setPosIsPublic(p.isPublic);
    setPosSort(p.sortOrder);
    setError(null);
    setPosOpen(true);
  }

  async function handleSavePos(e: FormEvent) {
    e.preventDefault();
    if (!selectedPeriodId) return;
    setError(null);
    setBusy(true);
    try {
      const payload = {
        slug,
        boardPeriodId: selectedPeriodId,
        departmentId: posDeptId === NONE_VALUE ? null : posDeptId,
        userId: posUserId === NONE_VALUE ? null : posUserId,
        fullName: posFullName,
        positionTitle: posTitle,
        phone: posPhone || null,
        isPublic: posIsPublic,
        sortOrder: posSort,
      };
      if (editingPos) {
        await updateCommitteePositionFn({ data: { ...payload, id: editingPos.id } });
      } else {
        await createCommitteePositionFn({ data: payload });
      }
      setPosOpen(false);
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan jabatan pengurus.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeletePos(id: string) {
    setError(null);
    setBusy(true);
    try {
      await deleteCommitteePositionFn({ data: { slug, id } });
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus jabatan pengurus.");
    } finally {
      setBusy(false);
    }
  }

  function handleSelectPeriod(periodId: string) {
    const targetPath = slug ? `/app/${slug}/kelembagaan/struktur` : "/app/kelembagaan/struktur";
    router.navigate({ to: targetPath, search: { periodId } as Record<string, string> });
  }

  return (
    <div className="space-y-6">
      {error && <Alert variant="destructive">{error}</Alert>}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle>Bidang / Seksi &amp; Tupoksi</CardTitle>
            <CardDescription>
              Daftar bidang organisasi beserta tugas pokok dan fungsi tertulisnya.
            </CardDescription>
          </div>
          {canEdit && (
            <Button size="sm" onClick={openCreateDept}>
              <Plus className="h-4 w-4" />
              <span>Tambah Bidang</span>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {departments.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada bidang. Contoh: Idarah, Imarah, Riayah, Sosial &amp; ZISWAF, Remaja Masjid.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {departments.map((d) => (
                <div key={d.id} className="rounded-lg border p-4 space-y-2 bg-card">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{d.name}</span>
                        {d.code && (
                          <Badge variant="outline" className="text-[10px]">
                            {d.code}
                          </Badge>
                        )}
                        {!d.isActive && <Badge variant="destructive">Nonaktif</Badge>}
                      </div>
                      {d.description && (
                        <p className="text-xs text-muted-foreground mt-1">{d.description}</p>
                      )}
                    </div>
                    {canEdit && (
                      <Button variant="ghost" size="icon-sm" onClick={() => openEditDept(d)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                  {d.tupoksi && (
                    <div className="text-xs whitespace-pre-line rounded-md bg-muted/40 p-2.5">
                      <div className="font-medium text-muted-foreground mb-1">Tupoksi</div>
                      {d.tupoksi}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <CardTitle>Struktur Pengurus</CardTitle>
            <CardDescription>
              Jabatan SK DKM per periode (terpisah dari role akses login aplikasi).
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {periods.length > 0 && (
              <Select
                items={periodItems}
                value={selectedPeriodId ?? null}
                onValueChange={(v) => {
                  if (v) handleSelectPeriod(v);
                }}
              >
                <SelectTrigger className="w-56" size="sm">
                  <SelectValue placeholder="Pilih periode" />
                </SelectTrigger>
                <SelectContent>
                  {periods.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} ({BOARD_PERIOD_STATUS_LABELS[p.status]})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {canEditSelectedPeriod && (
              <Button size="sm" onClick={openCreatePos}>
                <Plus className="h-4 w-4" />
                <span>Tambah Jabatan</span>
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {periods.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Buat periode kepengurusan terlebih dahulu pada tab Periode.
            </p>
          ) : positions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada data struktur pengurus untuk periode <strong>{selectedPeriod?.name}</strong>
              .
            </p>
          ) : (
            <>
              {selectedPeriod?.status === "ARCHIVED" && (
                <Alert className="mb-4">
                  Periode ini sudah diarsipkan sehingga struktur pengurus bersifat baca-saja.
                </Alert>
              )}
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Jabatan</TableHead>
                    <TableHead>Nama Pengurus</TableHead>
                    <TableHead>Bidang</TableHead>
                    <TableHead>Akun Sistem</TableHead>
                    <TableHead>Publik</TableHead>
                    {canEditSelectedPeriod && <TableHead className="text-right">Aksi</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {positions.map((pos) => (
                    <TableRow key={pos.id}>
                      <TableCell className="font-medium">{pos.positionTitle}</TableCell>
                      <TableCell>
                        <div>{pos.fullName}</div>
                        {pos.phone && (
                          <div className="text-xs text-muted-foreground">{pos.phone}</div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        {pos.departmentName ?? (
                          <span className="text-muted-foreground">Pengurus Inti</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        {pos.linkedUserName ? (
                          <div>
                            <div>{pos.linkedUserName}</div>
                            <div className="text-muted-foreground">{pos.linkedUserEmail}</div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={pos.isPublic ? "secondary" : "outline"}>
                          {pos.isPublic ? "Tampil" : "Internal"}
                        </Badge>
                      </TableCell>
                      {canEditSelectedPeriod && (
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              disabled={busy}
                              onClick={() => openEditPos(pos)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              disabled={busy}
                              onClick={() => handleDeletePos(pos.id)}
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
            </>
          )}
        </CardContent>
      </Card>

      {/* Dialog Bidang */}
      <Dialog open={deptOpen} onOpenChange={setDeptOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingDept ? "Edit Bidang" : "Tambah Bidang Baru"}</DialogTitle>
            <DialogDescription>
              Atur nama, deskripsi, dan tupoksi bidang sesuai struktur DKM.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveDept} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="dept-name">Nama Bidang</Label>
                <Input
                  id="dept-name"
                  required
                  placeholder="Imarah (Peribadatan & Dakwah)"
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dept-code">Kode (Opsional)</Label>
                <Input
                  id="dept-code"
                  placeholder="IMR"
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dept-desc">Deskripsi Ringkas</Label>
              <Input
                id="dept-desc"
                value={deptDesc}
                onChange={(e) => setDeptDesc(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dept-tupoksi">Tupoksi (Tugas Pokok &amp; Fungsi)</Label>
              <Textarea
                id="dept-tupoksi"
                rows={4}
                placeholder="- Menyusun jadwal imam dan khatib&#10;- Menyelenggarakan kajian rutin"
                value={deptTupoksi}
                onChange={(e) => setDeptTupoksi(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 items-center">
              <div className="space-y-1.5">
                <Label htmlFor="dept-sort">Urutan Tampil</Label>
                <Input
                  id="dept-sort"
                  type="number"
                  min={0}
                  value={deptSort}
                  onChange={(e) => setDeptSort(Number(e.target.value) || 0)}
                />
              </div>
              {editingDept && (
                <label className="flex items-center gap-2 text-sm pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={deptActive}
                    onChange={(e) => setDeptActive(e.target.checked)}
                    className="h-4 w-4 rounded border-input"
                  />
                  <span>Bidang aktif</span>
                </label>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDeptOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Menyimpan..." : "Simpan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Jabatan Pengurus */}
      <Dialog open={posOpen} onOpenChange={setPosOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingPos ? "Edit Jabatan" : "Tambah Jabatan Pengurus"}</DialogTitle>
            <DialogDescription>Periode: {selectedPeriod?.name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSavePos} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="pos-title">Judul Jabatan (SK)</Label>
                <Input
                  id="pos-title"
                  required
                  placeholder="Ketua Umum / Sekretaris I"
                  value={posTitle}
                  onChange={(e) => setPosTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pos-name">Nama Lengkap</Label>
                <Input
                  id="pos-name"
                  required
                  placeholder="H. Ahmad Fauzi"
                  value={posFullName}
                  onChange={(e) => setPosFullName(e.target.value)}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="pos-dept">Bidang (Opsional)</Label>
                <Select
                  items={posDeptItems}
                  value={posDeptId}
                  onValueChange={(v) => {
                    if (v) setPosDeptId(v);
                  }}
                >
                  <SelectTrigger id="pos-dept" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_VALUE}>Pengurus Inti (tanpa bidang)</SelectItem>
                    {departments
                      .filter((d) => d.isActive)
                      .map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pos-user">Tautan Akun Sistem (Opsional)</Label>
                <Select
                  items={posUserItems}
                  value={posUserId}
                  onValueChange={(v) => {
                    if (v) setPosUserId(v);
                  }}
                >
                  <SelectTrigger id="pos-user" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_VALUE}>Tidak ditautkan</SelectItem>
                    {activeMembers.map((m) => (
                      <SelectItem key={m.userId} value={m.userId}>
                        {m.name} ({m.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="pos-phone">No. HP / Kontak (Opsional)</Label>
                <Input
                  id="pos-phone"
                  value={posPhone}
                  onChange={(e) => setPosPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pos-sort">Urutan Tampil</Label>
                <Input
                  id="pos-sort"
                  type="number"
                  min={0}
                  value={posSort}
                  onChange={(e) => setPosSort(Number(e.target.value) || 0)}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={posIsPublic}
                onChange={(e) => setPosIsPublic(e.target.checked)}
                className="h-4 w-4 rounded border-input"
              />
              <span>Tampilkan jabatan ini di Halaman Publik Transparan</span>
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setPosOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Menyimpan..." : "Simpan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
