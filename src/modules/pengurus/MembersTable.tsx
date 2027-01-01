import { KeyRound, MoreHorizontal, Pencil, UserCheck, UserX } from "lucide-react";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { MosqueRole } from "@/db/schema/core";
import { formatDate } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/rbac";
import type { PengurusMemberItem } from "@/types/pengurus";

export const NO_DEPARTMENT_VALUE = "__NONE__";

export const ROLE_OPTIONS: MosqueRole[] = [
  "ADMIN_KETUA",
  "SEKRETARIS",
  "BENDAHARA",
  "KOORDINATOR_BIDANG",
  "PENGAWAS",
];

interface MembersTableProps {
  members: PengurusMemberItem[];
  canManage: boolean;
  currentUserId: string;
  onEditAccess: (m: PengurusMemberItem) => void;
  onResetPassword: (m: PengurusMemberItem) => void;
  onToggleStatus: (m: PengurusMemberItem) => void;
}

export function MembersTable({
  members,
  canManage,
  currentUserId,
  onEditAccess,
  onResetPassword,
  onToggleStatus,
}: MembersTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="min-w-52">Pengurus</TableHead>
          <TableHead className="min-w-44">Role Akses</TableHead>
          <TableHead className="min-w-36">Status</TableHead>
          <TableHead className="min-w-28">Bergabung</TableHead>
          {canManage && <TableHead className="w-24 text-right">Aksi</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {members.map((m) => {
          const isSelf = m.userId === currentUserId;
          const showResetPw = m.isActive && !isSelf;
          const showToggleStatus = !isSelf;
          const actionCount = 1 + Number(showResetPw) + Number(showToggleStatus);

          return (
            <TableRow key={m.memberId} className={m.isActive ? "" : "opacity-65"}>
              <TableCell className="max-w-xs whitespace-normal">
                <div className="flex items-center gap-2.5">
                  <UserAvatar name={m.name} image={m.image} size="sm" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 font-medium">
                      <span>{m.name}</span>
                      {isSelf && <Badge variant="outline">Anda</Badge>}
                    </div>
                    <div className="text-xs text-muted-foreground">{m.email}</div>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <div className="flex flex-col items-start gap-1">
                  <Badge variant="secondary">{ROLE_LABELS[m.role]}</Badge>
                  {m.role === "KOORDINATOR_BIDANG" && (
                    <Badge variant="outline">{m.departmentName ?? "Belum ditugaskan"}</Badge>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  <Badge variant={m.isActive ? "default" : "secondary"}>
                    {m.isActive ? "Aktif" : "Nonaktif"}
                  </Badge>
                  {m.mustChangePassword && <Badge variant="outline">Wajib Ganti PW</Badge>}
                </div>
              </TableCell>
              <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                {formatDate(m.joinedAt)}
              </TableCell>
              {canManage && (
                <TableCell className="text-right">
                  {actionCount === 1 ? (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => onEditAccess(m)}
                      aria-label={`Edit akses ${m.name}`}
                    >
                      <Pencil data-icon="inline-start" />
                      <span>Edit Akses</span>
                    </Button>
                  ) : (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Aksi untuk ${m.name}`}
                          />
                        }
                      >
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuGroup>
                          <DropdownMenuItem onClick={() => onEditAccess(m)}>
                            <Pencil />
                            <span>Edit Akses</span>
                          </DropdownMenuItem>
                          {showResetPw && (
                            <DropdownMenuItem onClick={() => onResetPassword(m)}>
                              <KeyRound />
                              <span>Reset Password</span>
                            </DropdownMenuItem>
                          )}
                          {!m.isActive && showToggleStatus && (
                            <DropdownMenuItem onClick={() => onToggleStatus(m)}>
                              <UserCheck />
                              <span>Aktifkan</span>
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuGroup>
                        {m.isActive && showToggleStatus && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuGroup>
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => onToggleStatus(m)}
                              >
                                <UserX />
                                <span>Nonaktifkan</span>
                              </DropdownMenuItem>
                            </DropdownMenuGroup>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </TableCell>
              )}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
