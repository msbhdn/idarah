import { useRouter } from "@tanstack/react-router";
import { Archive, CheckCircle2, Pencil, Plus } from "lucide-react";
import { useState, type SubmitEvent } from "react";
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
import type { BoardPeriodStatus, LegalDocumentCategory } from "@/db/schema/kelembagaan";
import { BOARD_PERIOD_STATUS_LABELS, LEGAL_CATEGORY_LABELS } from "./rules";
import { createBoardPeriodFn, transitionBoardPeriodFn, updateBoardPeriodFn } from "./server";

export interface BoardPeriodItem {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: BoardPeriodStatus;
  decreeDocumentId: string | null;
  decreeTitle: string | null;
  decreeNumber: string | null;
}

export interface LegalDocOption {
  id: string;
  title: string;
  documentNumber: string | null;
  category: LegalDocumentCategory;
}

const NO_DECREE = "__NONE__";

function formatDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y ?? 2000, (m ?? 1) - 1, d ?? 1)).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function statusBadgeVariant(status: BoardPeriodStatus): "default" | "secondary" | "outline" {
  if (status === "ACTIVE") return "default";
  if (status === "DRAFT") return "secondary";
  return "outline";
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
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BoardPeriodItem | null>(null);
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [decreeId, setDecreeId] = useState<string>(NO_DECREE);

  const [confirmTransition, setConfirmTransition] = useState<{
    period: BoardPeriodItem;
    toStatus: "ACTIVE" | "ARCHIVED";
  } | null>(null);

  const decreeItems: Record<string, string> = {
    [NO_DECREE]: "Tidak ditautkan",
    ...Object.fromEntries(
      legalDocs.map((doc) => [
        doc.id,
        `[${LEGAL_CATEGORY_LABELS[doc.category]}] ${doc.title}${doc.documentNumber ? ` (${doc.documentNumber})` : ""}`,
      ])
    ),
  };

  function openCreate() {
    setEditing(null);
    setName("");
    setStartDate("");
    setEndDate("");
    setDecreeId(NO_DECREE);
    setError(null);
    setDialogOpen(true);
  }

  function openEdit(item: BoardPeriodItem) {
    setEditing(item);
    setName(item.name);
    setStartDate(item.startDate);
    setEndDate(item.endDate);
    setDecreeId(item.decreeDocumentId ?? NO_DECREE);
    setError(null);
    setDialogOpen(true);
  }

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const payload = {
        slug,
        name,
        startDate,
        endDate,
        decreeDocumentId: decreeId === NO_DECREE ? null : decreeId,
      };
      if (editing) {
        await updateBoardPeriodFn({ data: { ...payload, id: editing.id } });
      } else {
        await createBoardPeriodFn({ data: payload });
      }
      setDialogOpen(false);
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan periode kepengurusan.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmTransition() {
    if (!confirmTransition) return;
    setError(null);
    setBusy(true);
    try {
      await transitionBoardPeriodFn({
        data: {
          slug,
          id: confirmTransition.period.id,
          toStatus: confirmTransition.toStatus,
        },
      });
      setConfirmTransition(null);
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status periode.");
      setConfirmTransition(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <Alert variant="destructive">{error}</Alert>}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle>Periode Kepengurusan</CardTitle>
            <CardDescription>
              Hanya boleh ada 1 periode Aktif pada satu waktu. Periode lama disimpan sebagai arsip
              historis.
            </CardDescription>
          </div>
          {canEdit && (
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              <span>Tambah Periode</span>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {periods.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada periode kepengurusan. Tambahkan periode pertama untuk mulai menyusun
              struktur DKM dan program kerja.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama Periode</TableHead>
                  <TableHead>Masa Bakti</TableHead>
                  <TableHead>SK Pengangkatan</TableHead>
                  <TableHead>Status</TableHead>
                  {(canEdit || canApprove) && <TableHead className="text-right">Aksi</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {periods.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDate(p.startDate)} – {formatDate(p.endDate)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {p.decreeTitle ? (
                        <div>
                          <div>{p.decreeTitle}</div>
                          {p.decreeNumber && (
                            <div className="text-muted-foreground">{p.decreeNumber}</div>
                          )}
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
                          {canEdit && p.status !== "ARCHIVED" && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => openEdit(p)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Edit</span>
                            </Button>
                          )}
                          {canApprove && p.status === "DRAFT" && (
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() =>
                                setConfirmTransition({ period: p, toStatus: "ACTIVE" })
                              }
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Aktifkan</span>
                            </Button>
                          )}
                          {canApprove && p.status === "ACTIVE" && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() =>
                                setConfirmTransition({ period: p, toStatus: "ARCHIVED" })
                              }
                            >
                              <Archive className="h-3.5 w-3.5" />
                              <span>Arsipkan</span>
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Periode" : "Tambah Periode Baru"}</DialogTitle>
            <DialogDescription>
              Periode baru dibuat sebagai Draf dan dapat diaktifkan oleh Admin/Ketua.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="per-name">Nama Periode</Label>
              <Input
                id="per-name"
                required
                placeholder="Periode 2026–2029"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="per-start">Tanggal Mulai</Label>
                <Input
                  id="per-start"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="per-end">Tanggal Selesai</Label>
                <Input
                  id="per-end"
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="per-decree">Dokumen SK Pengangkatan (Opsional)</Label>
              <Select
                items={decreeItems}
                value={decreeId}
                onValueChange={(v) => {
                  if (v) setDecreeId(v);
                }}
              >
                <SelectTrigger id="per-decree" className="w-full">
                  <SelectValue placeholder="Pilih dokumen legalitas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_DECREE}>Tidak ditautkan</SelectItem>
                  {legalDocs.map((doc) => (
                    <SelectItem key={doc.id} value={doc.id}>
                      [{LEGAL_CATEGORY_LABELS[doc.category]}] {doc.title}
                      {doc.documentNumber ? ` (${doc.documentNumber})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Menyimpan..." : "Simpan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={confirmTransition !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmTransition(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmTransition?.toStatus === "ACTIVE"
                ? "Aktifkan Periode Kepengurusan?"
                : "Arsipkan Periode Kepengurusan?"}
            </DialogTitle>
            <DialogDescription>
              {confirmTransition?.toStatus === "ACTIVE"
                ? `Periode "${confirmTransition.period.name}" akan menjadi periode aktif tunggal masjid ini.`
                : `Periode "${confirmTransition?.period.name}" akan diarsipkan secara permanen dan tidak dapat diubah lagi.`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmTransition(null)}>
              Batal
            </Button>
            <Button disabled={busy} onClick={handleConfirmTransition}>
              {busy
                ? "Memproses..."
                : confirmTransition?.toStatus === "ACTIVE"
                  ? "Ya, Aktifkan"
                  : "Ya, Arsipkan"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
