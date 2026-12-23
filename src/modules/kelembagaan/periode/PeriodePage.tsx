import { Archive, CheckCircle2, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { BoardPeriodStatus } from "@/db/schema/kelembagaan";
import { formatDate } from "@/lib/format";
import type { BoardPeriodItem, LegalDocOption } from "@/types/kelembagaan";
import { BOARD_PERIOD_STATUS_LABELS } from "../rules";
import { PeriodeFormDialog } from "./PeriodeFormDialog";
import { PeriodeTransitionDialog, type PeriodeTransitionTarget } from "./PeriodeTransitionDialog";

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
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BoardPeriodItem | null>(null);
  const [confirmTransition, setConfirmTransition] = useState<PeriodeTransitionTarget | null>(null);

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(item: BoardPeriodItem) {
    setEditing(item);
    setDialogOpen(true);
  }

  return (
    <div className="flex flex-col gap-4">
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
              <Plus data-icon="inline-start" />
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
                      {formatDate(p.startDate)} - {formatDate(p.endDate)}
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
                            <Button variant="outline" size="sm" onClick={() => openEdit(p)}>
                              <Pencil data-icon="inline-start" />
                              <span className="hidden sm:inline">Edit</span>
                            </Button>
                          )}
                          {canApprove && p.status === "DRAFT" && (
                            <Button
                              size="sm"
                              onClick={() =>
                                setConfirmTransition({ period: p, toStatus: "ACTIVE" })
                              }
                            >
                              <CheckCircle2 data-icon="inline-start" />
                              <span>Aktifkan</span>
                            </Button>
                          )}
                          {canApprove && p.status === "ACTIVE" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setConfirmTransition({ period: p, toStatus: "ARCHIVED" })
                              }
                            >
                              <Archive data-icon="inline-start" />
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

      <PeriodeFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        slug={slug}
        editing={editing}
        legalDocs={legalDocs}
      />

      <PeriodeTransitionDialog
        target={confirmTransition}
        slug={slug}
        onClose={() => setConfirmTransition(null)}
      />
    </div>
  );
}
