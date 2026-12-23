import { AlertTriangle, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { LegalDocumentCategory } from "@/db/schema/kelembagaan";
import { useServerAction } from "@/hooks/use-server-action";
import { formatDate } from "@/lib/format";
import type { LegalDocumentItem } from "@/types/kelembagaan";
import { LEGAL_CATEGORY_LABELS, LEGAL_EXPIRY_STATUS_LABELS } from "../rules";
import { deleteLegalDocumentFn } from "../server";
import { LegalDocumentFormDialog } from "./LegalDocumentFormDialog";

const LEGAL_CATEGORIES = Object.keys(LEGAL_CATEGORY_LABELS) as LegalDocumentCategory[];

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
  const { busy, error, run } = useServerAction();
  const [categoryFilter, setCategoryFilter] = useState<string>(ALL_FILTER);
  const [expiryFilter, setExpiryFilter] = useState<string>(ALL_FILTER);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LegalDocumentItem | null>(null);

  const expiredCount = documents.filter((d) => d.expiryStatus === "EXPIRED").length;
  const soonCount = documents.filter((d) => d.expiryStatus === "EXPIRING_SOON").length;

  const filteredDocs = documents.filter((d) => {
    if (categoryFilter !== ALL_FILTER && d.category !== categoryFilter) return false;
    if (expiryFilter !== ALL_FILTER && d.expiryStatus !== expiryFilter) return false;
    return true;
  });

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(doc: LegalDocumentItem) {
    setEditing(doc);
    setDialogOpen(true);
  }

  async function handleDelete(doc: LegalDocumentItem) {
    if (!window.confirm(`Hapus dokumen "${doc.title}" beserta lampirannya?`)) return;
    await run(() => deleteLegalDocumentFn({ data: { slug, id: doc.id } }), {
      fallbackError: "Gagal menghapus dokumen.",
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <Alert variant="destructive">{error}</Alert>}

      {(expiredCount > 0 || soonCount > 0) && (
        <Alert variant={expiredCount > 0 ? "destructive" : "default"}>
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>
              Pengingat masa berlaku: <strong>{expiredCount}</strong> dokumen kedaluwarsa dan{" "}
              <strong>{soonCount}</strong> dokumen akan berakhir dalam 60 hari ke depan.
            </span>
          </div>
        </Alert>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>Repositori Dokumen Legalitas</CardTitle>
            <CardDescription>
              Seluruh lampiran disimpan privat dan hanya dapat diakses pengurus terdaftar.
            </CardDescription>
          </div>
          {canCreate && (
            <Button size="sm" onClick={openCreate}>
              <Plus data-icon="inline-start" />
              <span>Tambah Dokumen</span>
            </Button>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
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
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>Semua Kategori</SelectItem>
                  {LEGAL_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {LEGAL_CATEGORY_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectGroup>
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
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>Semua Status Berlaku</SelectItem>
                  <SelectItem value="EXPIRED">Kedaluwarsa</SelectItem>
                  <SelectItem value="EXPIRING_SOON">Segera Berakhir (&lt;= 60 hari)</SelectItem>
                  <SelectItem value="VALID">Berlaku</SelectItem>
                </SelectGroup>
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
                          <span className="max-w-36 truncate">
                            {doc.fileName ?? "Lihat Berkas"}
                          </span>
                          <ExternalLink className="size-3 shrink-0" />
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
                              aria-label={`Edit ${doc.title}`}
                              disabled={busy}
                              onClick={() => openEdit(doc)}
                            >
                              <Pencil />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Hapus ${doc.title}`}
                              disabled={busy}
                              onClick={() => void handleDelete(doc)}
                            >
                              <Trash2 className="text-destructive" />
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

      <LegalDocumentFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        slug={slug}
        editing={editing}
      />
    </div>
  );
}
