import { AlertTriangle, ExternalLink, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useState } from "react";
import { HeadingSmall } from "@/components/heading-small";
import { Alert } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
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
  const { busy, run } = useServerAction();
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>(ALL_FILTER);
  const [expiryFilter, setExpiryFilter] = useState<string>(ALL_FILTER);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LegalDocumentItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LegalDocumentItem | null>(null);

  const expiredCount = documents.filter((d) => d.expiryStatus === "EXPIRED").length;
  const soonCount = documents.filter((d) => d.expiryStatus === "EXPIRING_SOON").length;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredDocs = documents.filter((d) => {
    if (categoryFilter !== ALL_FILTER && d.category !== categoryFilter) return false;
    if (expiryFilter !== ALL_FILTER && d.expiryStatus !== expiryFilter) return false;
    if (normalizedQuery) {
      const matchesTitle = d.title.toLowerCase().includes(normalizedQuery);
      const matchesNumber = (d.documentNumber ?? "").toLowerCase().includes(normalizedQuery);
      if (!matchesTitle && !matchesNumber) return false;
    }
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

  async function handleConfirmDelete() {
    if (!deleteTarget) return;

    const res = await run(() => deleteLegalDocumentFn({ data: { slug, id: deleteTarget.id } }), {
      fallbackError: "Gagal menghapus dokumen.",
    });

    if (res.ok) {
      toast.add({
        type: "success",
        title: "Dokumen legalitas dihapus",
        description: `Dokumen "${deleteTarget.title}" telah dihapus.`,
      });
      setDeleteTarget(null);
      return;
    }

    toast.add({
      type: "error",
      title: "Gagal menghapus dokumen",
      description: res.error,
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <HeadingSmall
          title="Repositori Dokumen Legalitas"
          description="Seluruh lampiran disimpan privat dan hanya dapat diakses pengurus terdaftar"
        />
        {canCreate && (
          <Button onClick={openCreate}>
            <Plus data-icon="inline-start" />
            <span>Tambah Dokumen</span>
          </Button>
        )}
      </div>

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

      <div className="flex flex-col gap-2 @3xl:flex-row @3xl:items-center">
        <InputGroup className="w-full @3xl:w-auto @3xl:flex-1">
          <InputGroupAddon align="inline-start">
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="text"
            placeholder="Cari judul atau nomor dokumen..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Cari judul atau nomor dokumen"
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

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center @3xl:shrink-0 @3xl:flex-nowrap">
          <Select
            items={CATEGORY_FILTER_ITEMS}
            value={categoryFilter}
            onValueChange={(v) => {
              if (v) setCategoryFilter(v);
            }}
          >
            <SelectTrigger className="w-full sm:w-45">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_FILTER}>
                  <span className="max-w-full sm:max-w-45 whitespace-normal">Semua Kategori</span>
                </SelectItem>
                {LEGAL_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    <span className="max-w-full sm:max-w-45 whitespace-normal">
                      {LEGAL_CATEGORY_LABELS[c]}
                    </span>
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
            <SelectTrigger className="w-full sm:w-60">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_FILTER}>
                  <span className="max-w-full sm:max-w-60 whitespace-normal">
                    Semua Status Berlaku
                  </span>
                </SelectItem>
                <SelectItem value="EXPIRED">
                  <span className="max-w-full sm:max-w-60 whitespace-normal">Kedaluwarsa</span>
                </SelectItem>
                <SelectItem value="EXPIRING_SOON">
                  <span className="max-w-full sm:max-w-60 whitespace-normal">
                    Segera Berakhir (&lt;= 60 hari)
                  </span>
                </SelectItem>
                <SelectItem value="VALID">
                  <span className="max-w-full sm:max-w-60 whitespace-normal">Berlaku</span>
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      <ScrollArea className="w-full rounded-xl border shadow-xs">
        <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
          {filteredDocs.length === 0 ? (
            <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
              <p className="text-sm">
                {documents.length === 0
                  ? "Belum ada dokumen legalitas."
                  : "Tidak ada dokumen yang sesuai filter."}
              </p>
              <p className="text-xs text-muted-foreground">
                {documents.length === 0
                  ? "Tambahkan dokumen legalitas masjid untuk menyimpan arsip secara aman."
                  : "Ubah kata kunci pencarian atau filter kategori dan status berlaku untuk melihat dokumen lain."}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dokumen</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Berlaku s/d</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Lampiran</TableHead>
                  {(canUpdate || canDelete) && (
                    <TableHead className="w-24 text-right">Aksi</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDocs.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell className="max-w-60 whitespace-normal">
                      <div className="font-medium">{doc.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {doc.documentNumber || "Tanpa nomor"}
                        {doc.issuer ? ` · ${doc.issuer}` : ""}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{LEGAL_CATEGORY_LABELS[doc.category]}</Badge>
                    </TableCell>
                    <TableCell>
                      {doc.expiresAt ? (
                        <div>
                          <div>{formatDate(doc.expiresAt)}</div>
                          {doc.daysRemaining !== null && (
                            <div className="text-xs text-muted-foreground">
                              {doc.daysRemaining < 0
                                ? `Lewat ${Math.abs(doc.daysRemaining)} hari`
                                : `${doc.daysRemaining} hari lagi`}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">Seumur hidup</span>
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
                    <TableCell>
                      {doc.fileId ? (
                        <a
                          href={`/api/files/${doc.fileId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          <span className="max-w-40 truncate">
                            {doc.fileName ?? "Lihat Berkas"}
                          </span>
                          <ExternalLink className="size-4 shrink-0" />
                        </a>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    {(canUpdate || canDelete) && (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {canUpdate && (
                            <Button
                              variant="outline"
                              size="xs"
                              aria-label={`Edit ${doc.title}`}
                              disabled={busy}
                              onClick={() => openEdit(doc)}
                            >
                              <Pencil data-icon="inline-start" />
                              <span>Edit</span>
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              variant="outline"
                              size="xs"
                              aria-label={`Hapus ${doc.title}`}
                              disabled={busy}
                              onClick={() => setDeleteTarget(doc)}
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
        </div>
        <ScrollBar orientation="horizontal" className="px-4" />
      </ScrollArea>

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Dokumen Legalitas?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget
                ? `Dokumen "${deleteTarget.title}" beserta lampirannya akan dihapus secara permanen.`
                : "Dokumen beserta lampirannya akan dihapus secara permanen."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy} className="px-4">
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy}
              className="px-4"
              onClick={() => void handleConfirmDelete()}
            >
              {busy && <Spinner data-icon="inline-start" />}
              <span>{busy ? "Menghapus..." : "Hapus"}</span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <LegalDocumentFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        slug={slug}
        editing={editing}
      />
    </div>
  );
}
