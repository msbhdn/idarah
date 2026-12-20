import { useRouter } from "@tanstack/react-router";
import { Check, Copy, KeyRound, Link2, MessageCircle, Trash2, UserPlus } from "lucide-react";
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
import type { MosqueRole } from "@/db/schema/core";
import { ROLE_LABELS } from "@/lib/rbac";
import {
  createInvitationFn,
  createMemberAccountDirectFn,
  resetMemberPasswordFn,
  revokeInvitationFn,
  updateMemberRoleOrStatusFn,
} from "./server";

export interface PengurusDepartmentItem {
  id: string;
  name: string;
}

export interface PengurusMemberItem {
  memberId: string;
  userId: string;
  name: string;
  email: string;
  role: MosqueRole;
  departmentId: string | null;
  departmentName: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  joinedAt: string | Date;
}

export interface PengurusInvitationItem {
  id: string;
  role: MosqueRole;
  departmentId: string | null;
  departmentName: string | null;
  email: string | null;
  expiresAt: string | Date;
  createdAt: string | Date;
  invitedByName: string;
}

export interface PengurusPageProps {
  slug?: string;
  mosque: { id: string; name: string; slug: string };
  canManage: boolean;
  currentUserId: string;
  departments: PengurusDepartmentItem[];
  members: PengurusMemberItem[];
  invitations: PengurusInvitationItem[];
}

const NO_DEPARTMENT_VALUE = "__NONE__";

const ROLE_OPTIONS: MosqueRole[] = [
  "ADMIN_KETUA",
  "SEKRETARIS",
  "BENDAHARA",
  "KOORDINATOR_BIDANG",
  "PENGAWAS",
];

function formatDate(input: string | Date): string {
  return new Date(input).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function PengurusPage({
  slug,
  mosque,
  canManage,
  currentUserId,
  departments,
  members,
  invitations,
}: PengurusPageProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteRole, setInviteRole] = useState<MosqueRole>("BENDAHARA");
  const [inviteDepartmentId, setInviteDepartmentId] = useState<string>(NO_DEPARTMENT_VALUE);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteDays, setInviteDays] = useState(7);
  const [createdInvite, setCreatedInvite] = useState<{
    inviteUrl: string;
    role: MosqueRole;
    expiresAt: string;
  } | null>(null);

  const [directOpen, setDirectOpen] = useState(false);
  const [directName, setDirectName] = useState("");
  const [directEmail, setDirectEmail] = useState("");
  const [directRole, setDirectRole] = useState<MosqueRole>("SEKRETARIS");
  const [directDepartmentId, setDirectDepartmentId] = useState<string>(NO_DEPARTMENT_VALUE);

  const [credentialResult, setCredentialResult] = useState<{
    title: string;
    name: string;
    email: string;
    temporaryPassword: string;
  } | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const departmentItems: Record<string, string> = {
    [NO_DEPARTMENT_VALUE]: "Belum ditugaskan",
    ...Object.fromEntries(departments.map((d) => [d.id, d.name])),
  };

  async function copyText(text: string, key: string) {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  }

  async function handleCreateInvite(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await createInvitationFn({
        data: {
          slug,
          role: inviteRole,
          departmentId:
            inviteRole === "KOORDINATOR_BIDANG" && inviteDepartmentId !== NO_DEPARTMENT_VALUE
              ? inviteDepartmentId
              : null,
          email: inviteEmail.trim() || undefined,
          expiresInDays: inviteDays,
        },
      });
      setCreatedInvite({
        inviteUrl: res.inviteUrl,
        role: res.role,
        expiresAt: res.expiresAt,
      });
      setInviteEmail("");
      setInviteDepartmentId(NO_DEPARTMENT_VALUE);
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat link undangan.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeInvite(invitationId: string) {
    setError(null);
    setBusy(true);
    try {
      await revokeInvitationFn({ data: { slug, invitationId } });
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membatalkan undangan.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateDirect(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await createMemberAccountDirectFn({
        data: {
          slug,
          name: directName,
          email: directEmail,
          role: directRole,
          departmentId:
            directRole === "KOORDINATOR_BIDANG" && directDepartmentId !== NO_DEPARTMENT_VALUE
              ? directDepartmentId
              : null,
        },
      });
      setDirectOpen(false);
      setDirectName("");
      setDirectEmail("");
      setDirectDepartmentId(NO_DEPARTMENT_VALUE);
      setCredentialResult({
        title: "Akun Pengurus Berhasil Dibuat",
        name: res.name,
        email: res.email,
        temporaryPassword: res.temporaryPassword,
      });
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat akun pengurus.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateMember(
    member: PengurusMemberItem,
    nextRole: MosqueRole,
    nextActive: boolean,
    nextDepartmentId?: string | null
  ) {
    setError(null);
    setBusy(true);
    try {
      await updateMemberRoleOrStatusFn({
        data: {
          slug,
          memberId: member.memberId,
          role: nextRole,
          departmentId: nextDepartmentId !== undefined ? nextDepartmentId : member.departmentId,
          isActive: nextActive,
        },
      });
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui pengurus.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResetPassword(member: PengurusMemberItem) {
    setError(null);
    setBusy(true);
    try {
      const res = await resetMemberPasswordFn({
        data: { slug, memberId: member.memberId },
      });
      setCredentialResult({
        title: "Password Sementara Baru",
        name: res.name,
        email: res.email,
        temporaryPassword: res.temporaryPassword,
      });
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mereset password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Pengurus &amp; Undangan</h2>
          <p className="text-sm text-muted-foreground">
            Kelola hak akses pengurus {mosque.name} tanpa wajib server email/SMTP.
          </p>
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setCreatedInvite(null);
                setInviteOpen(true);
              }}
            >
              <Link2 className="h-4 w-4" />
              <span>Buat Link Undangan</span>
            </Button>
            <Button onClick={() => setDirectOpen(true)}>
              <UserPlus className="h-4 w-4" />
              <span>Buat Akun Langsung</span>
            </Button>
          </div>
        )}
      </div>

      {error && <Alert variant="destructive">{error}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Daftar Pengurus</CardTitle>
          <CardDescription>
            Role akses menentukan kewenangan sistem (terpisah dari jabatan SK DKM).
          </CardDescription>
        </CardHeader>
        <CardContent>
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
                    <div className="space-y-1.5">
                      {canManage ? (
                        <Select
                          disabled={busy}
                          items={ROLE_LABELS}
                          value={m.role}
                          onValueChange={(value) => {
                            if (value) handleUpdateMember(m, value as MosqueRole, m.isActive);
                          }}
                        >
                          <SelectTrigger size="sm" className="w-44 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ROLE_OPTIONS.map((r) => (
                              <SelectItem key={r} value={r}>
                                {ROLE_LABELS[r]}
                              </SelectItem>
                            ))}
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
                                handleUpdateMember(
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
                              <SelectItem value={NO_DEPARTMENT_VALUE}>Belum ditugaskan</SelectItem>
                              {departments.map((d) => (
                                <SelectItem key={d.id} value={d.id}>
                                  {d.name}
                                </SelectItem>
                              ))}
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
                            onClick={() => handleResetPassword(m)}
                            title="Reset password sementara"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            <span className="hidden md:inline">Reset PW</span>
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => handleUpdateMember(m, m.role, !m.isActive)}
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

      <Card>
        <CardHeader>
          <CardTitle>Link Undangan Aktif</CardTitle>
          <CardDescription>
            Token undangan disimpan sebagai hash SHA-256 dan hanya berlaku satu kali.
          </CardDescription>
        </CardHeader>
        <CardContent>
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
                          size="sm"
                          disabled={busy}
                          onClick={() => handleRevokeInvite(inv.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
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

      {/* Dialog Buat Link Undangan */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Buat Link Undangan</DialogTitle>
            <DialogDescription>
              Bagikan link sekali pakai ini lewat WhatsApp kepada calon pengurus.
            </DialogDescription>
          </DialogHeader>

          {createdInvite ? (
            <div className="space-y-4">
              <Alert>
                Link hanya ditampilkan <strong>satu kali</strong>. Salin dan bagikan sekarang
                sebelum menutup jendela ini.
              </Alert>
              <div className="space-y-1.5">
                <Label>Link Undangan ({ROLE_LABELS[createdInvite.role]})</Label>
                <div className="flex gap-2">
                  <Input readOnly value={createdInvite.inviteUrl} />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => copyText(createdInvite.inviteUrl, "invite")}
                  >
                    {copiedKey === "invite" ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <Button
                  variant="secondary"
                  nativeButton={false}
                  render={
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `Assalamu'alaikum, silakan bergabung sebagai pengurus ${ROLE_LABELS[createdInvite.role]} di ${mosque.name} melalui link berikut (berlaku hingga ${formatDate(createdInvite.expiresAt)}):\n${createdInvite.inviteUrl}`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                    />
                  }
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Kirim via WhatsApp</span>
                </Button>
                <Button onClick={() => setInviteOpen(false)}>Selesai</Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCreateInvite} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="inv-role">Role Akses</Label>
                <Select
                  items={ROLE_LABELS}
                  value={inviteRole}
                  onValueChange={(value) => {
                    if (value) setInviteRole(value as MosqueRole);
                  }}
                >
                  <SelectTrigger id="inv-role" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLE_OPTIONS.map((r) => (
                      <SelectItem key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {inviteRole === "KOORDINATOR_BIDANG" && (
                <div className="space-y-1.5">
                  <Label htmlFor="inv-dept">Bidang Tugas</Label>
                  <Select
                    items={departmentItems}
                    value={inviteDepartmentId}
                    onValueChange={(value) => {
                      if (value) setInviteDepartmentId(value);
                    }}
                  >
                    <SelectTrigger id="inv-dept" className="w-full">
                      <SelectValue placeholder="Pilih bidang" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_DEPARTMENT_VALUE}>Belum ditugaskan</SelectItem>
                      {departments.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="inv-email">Kunci ke Email (Opsional)</Label>
                <Input
                  id="inv-email"
                  type="email"
                  placeholder="pengurus@masjid.id"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inv-days">Masa Berlaku (Hari)</Label>
                <Input
                  id="inv-days"
                  type="number"
                  min={1}
                  max={30}
                  value={inviteDays}
                  onChange={(e) => setInviteDays(Number(e.target.value) || 7)}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy ? "Membuat..." : "Buat Link"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Buat Akun Langsung */}
      <Dialog open={directOpen} onOpenChange={setDirectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Buat Akun Pengurus Langsung</DialogTitle>
            <DialogDescription>
              Sistem akan membuat password sementara yang wajib diganti saat login pertama pengurus.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateDirect} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="dir-name">Nama Lengkap</Label>
              <Input
                id="dir-name"
                required
                value={directName}
                onChange={(e) => setDirectName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dir-email">Email Login</Label>
              <Input
                id="dir-email"
                type="email"
                required
                value={directEmail}
                onChange={(e) => setDirectEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dir-role">Role Akses</Label>
              <Select
                items={ROLE_LABELS}
                value={directRole}
                onValueChange={(value) => {
                  if (value) setDirectRole(value as MosqueRole);
                }}
              >
                <SelectTrigger id="dir-role" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map((r) => (
                    <SelectItem key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {directRole === "KOORDINATOR_BIDANG" && (
              <div className="space-y-1.5">
                <Label htmlFor="dir-dept">Bidang Tugas</Label>
                <Select
                  items={departmentItems}
                  value={directDepartmentId}
                  onValueChange={(value) => {
                    if (value) setDirectDepartmentId(value);
                  }}
                >
                  <SelectTrigger id="dir-dept" className="w-full">
                    <SelectValue placeholder="Pilih bidang" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_DEPARTMENT_VALUE}>Belum ditugaskan</SelectItem>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDirectOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Menyimpan..." : "Buat Akun"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Kredensial Sementara (tampil sekali) */}
      <Dialog
        open={credentialResult !== null}
        onOpenChange={(open) => {
          if (!open) setCredentialResult(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{credentialResult?.title}</DialogTitle>
            <DialogDescription>
              Salin dan kirimkan kredensial ini secara aman kepada {credentialResult?.name}.
              Password sementara tidak dapat dilihat lagi setelah jendela ini ditutup.
            </DialogDescription>
          </DialogHeader>
          {credentialResult && (
            <div className="space-y-3">
              <div>
                <Label>Email</Label>
                <Input readOnly value={credentialResult.email} className="mt-1" />
              </div>
              <div>
                <Label>Password Sementara</Label>
                <div className="flex gap-2 mt-1">
                  <Input
                    readOnly
                    className="font-mono"
                    value={credentialResult.temporaryPassword}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => copyText(credentialResult.temporaryPassword, "pw")}
                  >
                    {copiedKey === "pw" ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <Button onClick={() => setCredentialResult(null)}>Selesai</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
