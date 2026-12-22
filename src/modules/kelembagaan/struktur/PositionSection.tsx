import { useRouter } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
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
  const { busy, error, run } = useServerAction();

  const periodItems: Record<string, string> = Object.fromEntries(
    periods.map((p) => [p.id, `${p.name} (${BOARD_PERIOD_STATUS_LABELS[p.status]})`])
  );

  function handleSelectPeriod(periodId: string) {
    const targetPath = slug ? `/app/${slug}/kelembagaan/struktur` : "/app/kelembagaan/struktur";
    router.navigate({ to: targetPath, search: { periodId } as Record<string, string> });
  }

  function handleDeletePos(id: string) {
    void run(() => deleteCommitteePositionFn({ data: { slug, id } }), {
      fallbackError: "Gagal menghapus jabatan pengurus.",
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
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
              value={selectedPeriod?.id ?? null}
              onValueChange={(v) => {
                if (v) handleSelectPeriod(v);
              }}
            >
              <SelectTrigger className="w-56" size="sm">
                <SelectValue placeholder="Pilih periode" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {periods.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} ({BOARD_PERIOD_STATUS_LABELS[p.status]})
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          )}
          {canEditSelectedPeriod && (
            <Button size="sm" onClick={onCreate}>
              <Plus data-icon="inline-start" />
              <span>Tambah Jabatan</span>
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {error && <Alert variant="destructive">{error}</Alert>}

        {periods.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Buat periode kepengurusan terlebih dahulu pada tab Periode.
          </p>
        ) : positions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Belum ada data struktur pengurus untuk periode <strong>{selectedPeriod?.name}</strong>.
          </p>
        ) : (
          <>
            {selectedPeriod?.status === "ARCHIVED" && (
              <Alert>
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
                        <span className="text-muted-foreground">-</span>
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
                            aria-label={`Edit jabatan ${pos.positionTitle}`}
                            disabled={busy}
                            onClick={() => onEdit(pos)}
                          >
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Hapus jabatan ${pos.positionTitle}`}
                            disabled={busy}
                            onClick={() => handleDeletePos(pos.id)}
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
          </>
        )}
      </CardContent>
    </Card>
  );
}
