import { useRouter } from "@tanstack/react-router";
import { AlertTriangle, ExternalLink, Pencil, Plus, Trash2, Upload } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import type { LegalDocumentCategory } from "@/db/schema/kelembagaan";
import { LEGAL_CATEGORY_LABELS, LEGAL_EXPIRY_STATUS_LABELS, type LegalExpiryStatus } from "./rules";
import { createLegalDocumentFn, deleteLegalDocumentFn, updateLegalDocumentFn } from "./server";

export interface LegalDocumentItem {
  id: string;
  category: LegalDocumentCategory;
  title: string;
  documentNumber: string | null;
  issuer: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  fileId: string | null;
  fileName: string | null;
  fileMimeType: string | null;
  fileSizeBytes: number | null;
  notes: string | null;
  expiryStatus: LegalExpiryStatus;
  daysRemaining: number | null;
}

const CATEGORIES: LegalDocumentCategory[] = [
  "SK_DKM",
  "AKTA_WAKAF",
  "SERTIFIKAT_TANAH",
  "IMB_PBG",
  "NPWP",
  "AD_ART",
  "REKENING_RESMI",
  "LAINNYA",
];

const ALL_FILTER = "ALL";

const CATEGORY_FILTER_ITEMS: Record<string, string> = {
  [ALL_FILTER]: "Semua Kategori",
  ...LEGAL_CATEGORY_LABELS,
};

const EXPIRY_FILTER_ITEMS: Record<string, string> = {
  [ALL_FILTER]: "Semua Status Berlaku",
  EXPIRED: "Kedaluwarsa",
  EXPIRING_SOON: "Segera Berakhir (<= 60 hari)",
  VALID: "Berlaku",
};

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "-";
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y ?? 2000, (m ?? 1) - 1, d ?? 1)).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatFileSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function LegalitasPage({
  slug,
  canCreate,
  canUpdate,
  canDelete,
  documents,
}: {
  slug?: string;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  documents: LegalDocumentItem[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState<string>(ALL_FILTER);
  const [expiryFilter, setExpiryFilter] = useState<string>(ALL_FILTER);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LegalDocumentItem | null>(null);
  const [category, setCategory] = useState<LegalDocumentCategory>("SK_DKM");
  const [title, setTitle] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [issuer, setIssuer] = useState("");
  const [issuedAt, setIssuedAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [notes, setNotes] = useState("");
  const [existingFileId, setExistingFileId] = useState<string | null>(null);
  const [existingFileName, setExistingFileName] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const expiredCount = documents.filter((d) => d.expiryStatus === "EXPIRED").length;
  const soonCount = documents.filter((d) => d.expiryStatus === "EXPIRING_SOON").length;

  const filteredDocs = documents.filter((d) => {
    if (categoryFilter !== ALL_FILTER && d.category !== categoryFilter) return false;
    if (expiryFilter !== ALL_FILTER && d.expiryStatus !== expiryFilter) return false;
    return true;
  });

  function openCreate() {
    setEditing(null);
    setCategory("SK_DKM");
    setTitle("");
    setDocumentNumber("");
    setIssuer("");
    setIssuedAt("");
    setExpiresAt("");
    setNotes("");
    setExistingFileId(null);
    setExistingFileName(null);
    setSelectedFile(null);
    setError(null);
    setDialogOpen(true);
  }

  function openEdit(doc: LegalDocumentItem) {
    setEditing(doc);
    setCategory(doc.category);
    setTitle(doc.title);
    setDocumentNumber(doc.documentNumber ?? "");
    setIssuer(doc.issuer ?? "");
    setIssuedAt(doc.issuedAt ?? "");
    setExpiresAt(doc.expiresAt ?? "");
    setNotes(doc.notes ?? "");
    setExistingFileId(doc.fileId);
    setExistingFileName(doc.fileName);
    setSelectedFile(null);
    setError(null);
    setDialogOpen(true);
  }

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      let fileId = existingFileId;
      if (selectedFile) {
        const formData = new FormData();
        formData.append("file", selectedFile);
        formData.append("purpose", "legal");
        if (slug) formData.append("slug", slug);

        const res = await fetch("/api/files/upload", {
          method: "POST",
          body: formData,
        });
        const body = (await res.json()) as { id?: string; error?: string };
        if (!res.ok || !body.id) {
          throw new Error(body.error ?? "Gagal mengunggah berkas lampiran.");
        }
        fileId = body.id;
      }

      const payload = {
        slug,
        category,
        title,
        documentNumber: documentNumber || null,
        issuer: issuer || null,
        issuedAt: issuedAt || null,
        expiresAt: expiresAt || null,
        fileId,
        notes: notes || null,
      };

      if (editing) {
        await updateLegalDocumentFn({ data: { ...payload, id: editing.id } });
      } else {
        await createLegalDocumentFn({ data: payload });
      }
      setDialogOpen(false);
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan dokumen legalitas.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(doc: LegalDocumentItem) {
    if (!window.confirm(`Hapus dokumen "${doc.title}" beserta lampirannya?`)) return;
    setError(null);
    setBusy(true);
    try {
      await deleteLegalDocumentFn({ data: { slug, id: doc.id } });
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus dokumen.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <Alert variant="destructive">{error}</Alert>}

      {(expiredCount > 0 || soonCount > 0) && (
        <Alert variant={expiredCount > 0 ? "destructive" : "default"}>
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>
              Pengingat masa berlaku: <strong>{expiredCount}</strong> dokumen kedaluwarsa dan{" "}
              <strong>{soonCount}</strong> dokumen akan berakhir dalam 60 hari ke depan.
            </span>
          </div>
        </Alert>
      )}

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <CardTitle>Repositori Dokumen Legalitas</CardTitle>
            <CardDescription>
              Seluruh lampiran disimpan privat dan hanya dapat diakses pengurus terdaftar.
            </CardDescription>
          </div>
          {canCreate && (
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              <span>Tambah Dokumen</span>
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Select
              items={CATEGORY_FILTER_ITEMS}
              value={categoryFilter}
              onValueChange={(v) => {
                if (v) setCategoryFilter(v);
              }}
            >
              <SelectTrigger size="sm" className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_FILTER}>Semua Kategori</SelectItem>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {LEGAL_CATEGORY_LABELS[c]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              items={EXPIRY_FILTER_ITEMS}
              value={expiryFilter}
              onValueChange={(v) => {
                if (v) setExpiryFilter(v);
              }}
            >
              <SelectTrigger size="sm" className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_FILTER}>Semua Status Berlaku</SelectItem>
                <SelectItem value="EXPIRED">Kedaluwarsa</SelectItem>
                <SelectItem value="EXPIRING_SOON">Segera Berakhir (&lt;= 60 hari)</SelectItem>
                <SelectItem value="VALID">Berlaku</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {filteredDocs.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada dokumen legalitas.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dokumen</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Berlaku s/d</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Lampiran</TableHead>
                  {(canUpdate || canDelete) && <TableHead className="text-right">Aksi</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDocs.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell>
                      <div className="font-medium">{doc.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {doc.documentNumber || "Tanpa nomor"}
                        {doc.issuer ? ` · ${doc.issuer}` : ""}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{LEGAL_CATEGORY_LABELS[doc.category]}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {doc.expiresAt ? (
                        <div>
                          <div>{formatDate(doc.expiresAt)}</div>
                          {doc.daysRemaining !== null && (
                            <div>
                              {doc.daysRemaining < 0
                                ? `Lewat ${Math.abs(doc.daysRemaining)} hari`
                                : `${doc.daysRemaining} hari lagi`}
                            </div>
                          )}
                        </div>
                      ) : (
                        "Seumur hidup"
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          doc.expiryStatus === "EXPIRED"
                            ? "destructive"
                            : doc.expiryStatus === "EXPIRING_SOON"
                              ? "default"
                              : "secondary"
                        }
                      >
                        {LEGAL_EXPIRY_STATUS_LABELS[doc.expiryStatus]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {doc.fileId ? (
                        <a
                          href={`/api/files/${doc.fileId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          <span className="truncate max-w-36">
                            {doc.fileName ?? "Lihat Berkas"}
                          </span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    {(canUpdate || canDelete) && (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          {canUpdate && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              disabled={busy}
                              onClick={() => openEdit(doc)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              disabled={busy}
                              onClick={() => handleDelete(doc)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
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
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Dokumen Legalitas" : "Tambah Dokumen Legalitas"}
            </DialogTitle>
            <DialogDescription>
              Format berkas didukung: PDF, JPG, PNG, WEBP, DOCX, XLSX (maks. 10 MB).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="leg-cat">Kategori</Label>
                <Select
                  items={LEGAL_CATEGORY_LABELS}
                  value={category}
                  onValueChange={(v) => {
                    if (v) setCategory(v as LegalDocumentCategory);
                  }}
                >
                  <SelectTrigger id="leg-cat" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {LEGAL_CATEGORY_LABELS[c]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="leg-num">Nomor Dokumen</Label>
                <Input
                  id="leg-num"
                  value={documentNumber}
                  onChange={(e) => setDocumentNumber(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="leg-title">Judul Dokumen</Label>
              <Input
                id="leg-title"
                required
                placeholder="SK Pengurus DKM 2026–2029"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="leg-issuer">Penerbit / Instansi (Opsional)</Label>
              <Input
                id="leg-issuer"
                placeholder="KUA / Kemenag / Notaris"
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="leg-issued">Tanggal Terbit</Label>
                <Input
                  id="leg-issued"
                  type="date"
                  value={issuedAt}
                  onChange={(e) => setIssuedAt(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="leg-exp">Kedaluwarsa (kosong = seumur hidup)</Label>
                <Input
                  id="leg-exp"
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="leg-file">Lampiran Berkas Privat</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="leg-file"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                />
              </div>
              {selectedFile ? (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Upload className="h-3 w-3" />
                  {selectedFile.name} ({formatFileSize(selectedFile.size)})
                </p>
              ) : (
                existingFileName && (
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Berkas saat ini: {existingFileName}</span>
                    <button
                      type="button"
                      className="text-destructive hover:underline"
                      onClick={() => {
                        setExistingFileId(null);
                        setExistingFileName(null);
                      }}
                    >
                      Lepas berkas
                    </button>
                  </div>
                )
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="leg-notes">Catatan (Opsional)</Label>
              <Textarea
                id="leg-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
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
    </div>
  );
}
