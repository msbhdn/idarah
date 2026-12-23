import { KeyRound } from "lucide-react";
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
import type { MosqueRole } from "@/db/schema/core";
import { useServerAction } from "@/hooks/use-server-action";
import { formatDate } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/rbac";
import type { PengurusDepartmentItem, PengurusMemberItem } from "@/types/pengurus";
import type { CredentialResult } from "./CredentialResultDialog";
import { resetMemberPasswordFn, updateMemberRoleOrStatusFn } from "./server";

export const NO_DEPARTMENT_VALUE = "__NONE__";

export const ROLE_OPTIONS: MosqueRole[] = [
  "ADMIN_KETUA",
  "SEKRETARIS",
  "BENDAHARA",
  "KOORDINATOR_BIDANG",
  "PENGAWAS",
];

interface MembersTableProps {
  slug?: string;
  canManage: boolean;
  currentUserId: string;
  departments: PengurusDepartmentItem[];
  departmentItems: Record<string, string>;
  members: PengurusMemberItem[];
  onResetPasswordResult: (result: CredentialResult) => void;
}

export function MembersTable({
  slug,
  canManage,
  currentUserId,
  departments,
  departmentItems,
  members,
  onResetPasswordResult,
}: MembersTableProps) {
  const { busy, error, run } = useServerAction();

  async function handleUpdateMember(
    member: PengurusMemberItem,
    nextRole: MosqueRole,
    nextActive: boolean,
    nextDepartmentId?: string | null
  ) {
    await run(
      () =>
        updateMemberRoleOrStatusFn({
          data: {
            slug,
            memberId: member.memberId,
            role: nextRole,
            departmentId: nextDepartmentId !== undefined ? nextDepartmentId : member.departmentId,
            isActive: nextActive,
          },
        }),
      { fallbackError: "Gagal memperbarui pengurus." }
    );
  }

  async function handleResetPassword(member: PengurusMemberItem) {
    const res = await run(
      () =>
        resetMemberPasswordFn({
          data: { slug, memberId: member.memberId },
        }),
      { fallbackError: "Gagal mereset password." }
    );
    if (res.ok) {
      onResetPasswordResult({
        title: "Password Sementara Baru",
        name: res.data.name,
        email: res.data.email,
        temporaryPassword: res.data.temporaryPassword,
      });
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Daftar Pengurus</CardTitle>
        <CardDescription>
          Role akses menentukan kewenangan sistem (terpisah dari jabatan SK DKM).
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {error && <Alert variant="destructive">{error}</Alert>}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pengurus</TableHead>
              <TableHead>Role Akses</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Bergabung</TableHead>
              {canManage && <TableHead className="text-right">Aksi</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((m) => (
              <TableRow key={m.memberId}>
                <TableCell>
                  <div className="font-medium">
                    {m.name}{" "}
                    {m.userId === currentUserId && (
                      <Badge variant="outline" className="ml-1 text-[10px]">
                        Anda
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground">{m.email}</div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-col gap-1.5">
                    {canManage ? (
                      <Select
                        disabled={busy}
                        items={ROLE_LABELS}
                        value={m.role}
                        onValueChange={(value) => {
                          if (value) void handleUpdateMember(m, value as MosqueRole, m.isActive);
                        }}
                      >
                        <SelectTrigger size="sm" className="w-44 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {ROLE_OPTIONS.map((r) => (
                              <SelectItem key={r} value={r}>
                                {ROLE_LABELS[r]}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    ) : (
                      <Badge variant="secondary">{ROLE_LABELS[m.role]}</Badge>
                    )}
                    {m.role === "KOORDINATOR_BIDANG" &&
                      (canManage ? (
                        <Select
                          disabled={busy}
                          items={departmentItems}
                          value={m.departmentId ?? NO_DEPARTMENT_VALUE}
                          onValueChange={(value) => {
                            if (value) {
                              void handleUpdateMember(
                                m,
                                m.role,
                                m.isActive,
                                value === NO_DEPARTMENT_VALUE ? null : value
                              );
                            }
                          }}
                        >
                          <SelectTrigger size="sm" className="w-44 text-xs">
                            <SelectValue placeholder="Pilih bidang" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value={NO_DEPARTMENT_VALUE}>Belum ditugaskan</SelectItem>
                              {departments.map((d) => (
                                <SelectItem key={d.id} value={d.id}>
                                  {d.name}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      ) : (
                        <div>
                          <Badge variant="outline" className="text-[10px]">
                            {m.departmentName ?? "Belum ditugaskan"}
                          </Badge>
                        </div>
                      ))}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    <Badge variant={m.isActive ? "default" : "destructive"}>
                      {m.isActive ? "Aktif" : "Nonaktif"}
                    </Badge>
                    {m.mustChangePassword && <Badge variant="outline">Wajib Ganti PW</Badge>}
                  </div>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {formatDate(m.joinedAt)}
                </TableCell>
                {canManage && (
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {m.isActive && m.userId !== currentUserId && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleResetPassword(m)}
                          title="Reset password sementara"
                        >
                          <KeyRound data-icon="inline-start" />
                          <span className="hidden md:inline">Reset PW</span>
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => void handleUpdateMember(m, m.role, !m.isActive)}
                      >
                        {m.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </Button>
                    </div>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
