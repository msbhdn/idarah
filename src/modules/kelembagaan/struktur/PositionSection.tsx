import { useRouter } from "@tanstack/react-router";
import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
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
import { useServerAction } from "@/hooks/use-server-action";
import type { CommitteePositionItem, PeriodOption } from "@/types/kelembagaan";
import { BOARD_PERIOD_STATUS_LABELS } from "../rules";
import { deleteCommitteePositionFn } from "../server";

export function PositionSection({
  slug,
  periods,
  selectedPeriod,
  positions,
  canEditSelectedPeriod,
  onCreate,
  onEdit,
}: {
  slug?: string;
  periods: PeriodOption[];
  selectedPeriod: PeriodOption | null;
  positions: CommitteePositionItem[];
  canEditSelectedPeriod: boolean;
  onCreate: () => void;
  onEdit: (pos: CommitteePositionItem) => void;
}) {
  const router = useRouter();
  const { busy, run } = useServerAction();
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<CommitteePositionItem | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredPositions = normalizedQuery
    ? positions.filter((pos) =>
        [
          pos.positionTitle,
          pos.fullName,
          pos.phone,
          pos.departmentName ?? "Pengurus Inti",
          pos.linkedUserName,
          pos.linkedUserEmail,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery)
      )
    : positions;

  const periodItems: Record<string, string> = Object.fromEntries(
    periods.map((p) => [p.id, `${p.name} (${BOARD_PERIOD_STATUS_LABELS[p.status]})`])
  );

  function handleSelectPeriod(periodId: string) {
    const targetPath = slug ? `/app/${slug}/kelembagaan/struktur` : "/app/kelembagaan/struktur";
    router.navigate({ to: targetPath, search: { periodId } as Record<string, string> });
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;

    const res = await run(
      () => deleteCommitteePositionFn({ data: { slug, id: deleteTarget.id } }),
      {
        fallbackError: "Gagal menghapus jabatan pengurus.",
      }
    );

    if (res.ok) {
      toast.add({
        type: "success",
        title: "Jabatan pengurus dihapus",
        description: `Jabatan "${deleteTarget.positionTitle}" (${deleteTarget.fullName}) telah dihapus.`,
      });
      setDeleteTarget(null);
      return;
    }

    toast.add({
      type: "error",
      title: "Gagal menghapus jabatan pengurus",
      description: res.error,
    });
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <HeadingSmall
          title="Struktur Pengurus"
          description="Jabatan SK DKM per periode (terpisah dari role akses login aplikasi)"
        />
        {canEditSelectedPeriod && (
          <Button onClick={onCreate}>
            <Plus data-icon="inline-start" />
            <span>Tambah Jabatan</span>
          </Button>
        )}
      </div>

      {selectedPeriod?.status === "ARCHIVED" && (
        <Alert>Periode ini sudah diarsipkan sehingga struktur pengurus bersifat baca-saja.</Alert>
      )}

      <div className="flex flex-col gap-2 @2xl:flex-row @2xl:items-center">
        <InputGroup className="w-full @2xl:w-auto @2xl:flex-1">
          <InputGroupAddon align="inline-start">
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="text"
            placeholder="Cari jabatan, nama pengurus, atau bidang..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Cari jabatan, nama pengurus, atau bidang"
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

        {periods.length > 0 && (
          <Select
            items={periodItems}
            value={selectedPeriod?.id ?? null}
            onValueChange={(v) => {
              if (v) handleSelectPeriod(v);
            }}
          >
            <SelectTrigger className="w-full @2xl:w-56 @2xl:shrink-0">
              <SelectValue placeholder="Pilih periode" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {periods.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    <span className="max-w-full @2xl:max-w-56 whitespace-normal">
                      {p.name} ({BOARD_PERIOD_STATUS_LABELS[p.status]})
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        )}
      </div>

      <ScrollArea className="w-full rounded-xl border shadow-xs">
        <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
          {periods.length === 0 ? (
            <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
              <p className="text-sm">Belum ada periode kepengurusan.</p>
              <p className="text-xs text-muted-foreground">
                Buat periode kepengurusan terlebih dahulu pada tab Periode.
              </p>
            </div>
          ) : positions.length === 0 ? (
            <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
              <p className="text-sm">Belum ada data struktur pengurus.</p>
              <p className="text-xs text-muted-foreground">
                Tambahkan jabatan pengurus untuk periode <strong>{selectedPeriod?.name}</strong>.
              </p>
            </div>
          ) : filteredPositions.length === 0 ? (
            <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
              <p className="text-sm">Tidak ada jabatan pengurus yang cocok.</p>
              <p className="text-xs text-muted-foreground">
                Ubah kata kunci pencarian atau pilih periode lain untuk melihat data pengurus.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Jabatan</TableHead>
                  <TableHead>Nama Pengurus</TableHead>
                  <TableHead>Bidang</TableHead>
                  <TableHead>Akun Sistem</TableHead>
                  <TableHead className="w-24">Publik</TableHead>
                  {canEditSelectedPeriod && <TableHead className="w-20 text-right">Aksi</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPositions.map((pos) => (
                  <TableRow key={pos.id}>
                    <TableCell className="max-w-50 whitespace-normal font-medium">
                      {pos.positionTitle}
                    </TableCell>
                    <TableCell className="max-w-50 whitespace-normal">
                      <div>{pos.fullName}</div>
                      {pos.phone && (
                        <div className="text-xs text-muted-foreground">{pos.phone}</div>
                      )}
                    </TableCell>
                    <TableCell className="max-w-50 whitespace-normal">
                      {pos.departmentName ?? (
                        <span className="text-muted-foreground">Pengurus Inti</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-50 whitespace-normal">
                      {pos.linkedUserName ? (
                        <div>
                          <div>{pos.linkedUserName}</div>
                          <div className="text-xs text-muted-foreground">{pos.linkedUserEmail}</div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={pos.isPublic ? "default" : "outline"}>
                        {pos.isPublic ? "Tampil" : "Internal"}
                      </Badge>
                    </TableCell>
                    {canEditSelectedPeriod && (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="xs"
                            aria-label={`Edit jabatan ${pos.positionTitle}`}
                            disabled={busy}
                            onClick={() => onEdit(pos)}
                          >
                            <Pencil data-icon="inline-start" />
                            <span>Edit</span>
                          </Button>
                          <Button
                            variant="outline"
                            size="xs"
                            aria-label={`Hapus jabatan ${pos.positionTitle}`}
                            disabled={busy}
                            onClick={() => setDeleteTarget(pos)}
                          >
                            <Trash2 className="text-destructive" />
                          </Button>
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
            <AlertDialogTitle>Hapus Jabatan Pengurus?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget
                ? `Jabatan "${deleteTarget.positionTitle}" (${deleteTarget.fullName}) akan dihapus dari periode ini.`
                : "Jabatan pengurus akan dihapus dari periode ini."}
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
    </section>
  );
}
