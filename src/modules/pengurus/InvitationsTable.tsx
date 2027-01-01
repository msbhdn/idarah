import { Trash2 } from "lucide-react";
import { useState } from "react";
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
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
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
import { formatDate } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/rbac";
import type { PengurusInvitationItem } from "@/types/pengurus";
import { revokeInvitationFn } from "./server";

interface InvitationsTableProps {
  slug?: string;
  canManage: boolean;
  invitations: PengurusInvitationItem[];
}

export function InvitationsTable({ slug, canManage, invitations }: InvitationsTableProps) {
  const [revokeTarget, setRevokeTarget] = useState<PengurusInvitationItem | null>(null);
  const { busy, run } = useServerAction();

  async function handleConfirmRevoke() {
    if (!revokeTarget) return;

    const res = await run(
      () => revokeInvitationFn({ data: { slug, invitationId: revokeTarget.id } }),
      { fallbackError: "Gagal membatalkan undangan." }
    );

    if (res.ok) {
      toast.add({
        type: "success",
        title: "Undangan dibatalkan",
        description: `Link undangan untuk role ${ROLE_LABELS[revokeTarget.role]} telah dibatalkan.`,
      });
      setRevokeTarget(null);
      return;
    }

    toast.add({
      type: "error",
      title: "Gagal membatalkan undangan",
      description: res.error,
    });
  }

  return (
    <>
      <ScrollArea className="w-full rounded-xl border shadow-xs">
        <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
          {invitations.length === 0 ? (
            <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
              <p className="text-sm">Belum ada link undangan aktif.</p>
              <p className="text-xs text-muted-foreground">
                Buat link undangan sekali pakai untuk mengundang calon pengurus melalui WhatsApp.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-44">Role</TableHead>
                  <TableHead className="min-w-52">Khusus Email</TableHead>
                  <TableHead className="min-w-32">Berlaku Hingga</TableHead>
                  <TableHead className="min-w-36">Dibuat Oleh</TableHead>
                  {canManage && <TableHead className="w-24 text-right">Aksi</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {invitations.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge variant="secondary">{ROLE_LABELS[inv.role]}</Badge>
                        {inv.departmentName && (
                          <Badge variant="outline">{inv.departmentName}</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-xs whitespace-normal text-xs">
                      {inv.email ?? "Terbuka (siapa saja dengan link)"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatDate(inv.expiresAt)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {inv.invitedByName}
                    </TableCell>
                    {canManage && (
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => setRevokeTarget(inv)}
                          aria-label={`Batalkan undangan ${ROLE_LABELS[inv.role]}`}
                        >
                          <Trash2 data-icon="inline-start" className="text-destructive" />
                          <span>Batalkan</span>
                        </Button>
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
        open={revokeTarget !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setRevokeTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Batalkan Link Undangan</AlertDialogTitle>
            <AlertDialogDescription>
              {revokeTarget
                ? `Link undangan untuk role ${ROLE_LABELS[revokeTarget.role]}${
                    revokeTarget.email ? ` (${revokeTarget.email})` : ""
                  } akan dinonaktifkan dan tidak lagi dapat digunakan.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy} className="px-4">
              Kembali
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy}
              className="px-4"
              onClick={() => void handleConfirmRevoke()}
            >
              {busy && <Spinner data-icon="inline-start" />}
              <span>{busy ? "Membatalkan..." : "Batalkan Undangan"}</span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
