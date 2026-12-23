import { Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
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
  const { busy, error, run } = useServerAction();

  async function handleRevoke(invitationId: string) {
    await run(() => revokeInvitationFn({ data: { slug, invitationId } }), {
      fallbackError: "Gagal membatalkan undangan.",
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Link Undangan Aktif</CardTitle>
        <CardDescription>
          Token undangan disimpan sebagai hash SHA-256 dan hanya berlaku satu kali.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {error && <Alert variant="destructive">{error}</Alert>}
        {invitations.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada link undangan aktif.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead>Khusus Email</TableHead>
                <TableHead>Berlaku Hingga</TableHead>
                <TableHead>Dibuat Oleh</TableHead>
                {canManage && <TableHead className="text-right">Aksi</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {invitations.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1">
                      <Badge variant="secondary">{ROLE_LABELS[inv.role]}</Badge>
                      {inv.departmentName && (
                        <Badge variant="outline" className="text-[10px]">
                          {inv.departmentName}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">
                    {inv.email ?? "Terbuka (siapa saja dengan link)"}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatDate(inv.expiresAt)}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {inv.invitedByName}
                  </TableCell>
                  {canManage && (
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        disabled={busy}
                        aria-label="Batalkan undangan"
                        onClick={() => void handleRevoke(inv.id)}
                      >
                        <Trash2 className="text-destructive" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
