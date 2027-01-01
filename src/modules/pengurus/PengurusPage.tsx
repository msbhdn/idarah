import { Link2, RotateCcw, Search, UserPlus, X } from "lucide-react";
import { useState } from "react";
import { Heading } from "@/components/heading";
import { HeadingSmall } from "@/components/heading-small";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { MosqueRole } from "@/db/schema/core";
import { formatNumber } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/rbac";
import type { PengurusMemberItem, PengurusPageProps } from "@/types/pengurus";
import { CredentialResultDialog, type CredentialResult } from "./CredentialResultDialog";
import { DirectAccountDialog } from "./DirectAccountDialog";
import { EditMemberAccessDialog } from "./EditMemberAccessDialog";
import { InvitationsTable } from "./InvitationsTable";
import { InviteDialog } from "./InviteDialog";
import { ResetPasswordConfirmDialog, ToggleMemberStatusDialog } from "./MemberActionDialogs";
import { MembersTable, NO_DEPARTMENT_VALUE, ROLE_OPTIONS } from "./MembersTable";
import { PendingDirectAccountsTable } from "./PendingDirectAccountsTable";

const ALL_FILTER = "ALL";

type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE" | "MUST_CHANGE_PASSWORD";

const ROLE_FILTER_ITEMS: Record<string, string> = {
  [ALL_FILTER]: "Semua Role",
  ...ROLE_LABELS,
};

const STATUS_FILTER_ITEMS: Record<StatusFilter, string> = {
  ALL: "Semua Status",
  ACTIVE: "Aktif",
  INACTIVE: "Nonaktif",
  MUST_CHANGE_PASSWORD: "Wajib Ganti PW",
};

export function PengurusPage({
  slug,
  mode,
  mosque,
  canManage,
  currentUserId,
  departments,
  members,
  invitations,
  pendingDirectAccounts,
}: PengurusPageProps) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const [directOpen, setDirectOpen] = useState(false);
  const [pendingTab, setPendingTab] = useState<"invitations" | "pending">("invitations");
  const [credentialResult, setCredentialResult] = useState<CredentialResult | null>(null);
  const [editingMember, setEditingMember] = useState<PengurusMemberItem | null>(null);
  const [resetTarget, setResetTarget] = useState<PengurusMemberItem | null>(null);
  const [toggleTarget, setToggleTarget] = useState<PengurusMemberItem | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>(ALL_FILTER);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  const departmentItems: Record<string, string> = {
    [NO_DEPARTMENT_VALUE]: "Belum ditugaskan",
    ...Object.fromEntries(departments.map((d) => [d.id, d.name])),
  };

  const activeCount = members.filter((m) => m.isActive).length;
  const inactiveCount = members.length - activeCount;
  const mustChangePasswordCount = members.filter((m) => m.mustChangePassword).length;
  const emailLockedCount = invitations.filter((inv) => inv.email !== null).length;
  const openInviteCount = invitations.length - emailLockedCount;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const hasActiveFilters =
    normalizedQuery !== "" || roleFilter !== ALL_FILTER || statusFilter !== "ALL";

  const filteredMembers = members.filter((m) => {
    if (roleFilter !== ALL_FILTER && m.role !== roleFilter) return false;
    if (statusFilter === "ACTIVE" && !m.isActive) return false;
    if (statusFilter === "INACTIVE" && m.isActive) return false;
    if (statusFilter === "MUST_CHANGE_PASSWORD" && !m.mustChangePassword) return false;
    if (!normalizedQuery) return true;

    return [m.name, m.email, m.departmentName, ROLE_LABELS[m.role]]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(normalizedQuery);
  });

  function resetFilters() {
    setSearchQuery("");
    setRoleFilter(ALL_FILTER);
    setStatusFilter("ALL");
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <Heading
          title="Pengurus & Undangan"
          description={`Kelola hak akses pengurus ${mosque.name} melalui tautan undangan atau pembuatan akun langsung.`}
        />
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setInviteOpen(true)}>
              <Link2 data-icon="inline-start" />
              <span>Buat Link Undangan</span>
            </Button>
            <Button onClick={() => setDirectOpen(true)}>
              <UserPlus data-icon="inline-start" />
              <span>Buat Akun Langsung</span>
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>Total Pengurus</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {formatNumber(members.length)} Pengurus
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-2 border-t pt-3 text-xs">
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Aktif</span>
                <span className="text-sm font-semibold tabular-nums">
                  {formatNumber(activeCount)}
                </span>
              </div>
              <div className="col-span-2 grid gap-2">
                <div className="flex items-center justify-between gap-0.5">
                  <span className="text-muted-foreground">Nonaktif</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {formatNumber(inactiveCount)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-0.5">
                  <span className="text-muted-foreground">Wajib Ganti PW</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {formatNumber(mustChangePasswordCount)}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {mode === "saas" ? (
          <Card>
            <CardHeader>
              <CardDescription>Undangan & Verifikasi Tertunda</CardDescription>
              <CardTitle className="text-xl tabular-nums">
                {formatNumber(invitations.length + pendingDirectAccounts.length)} Tertunda
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2 border-t pt-3 text-xs">
                <div className="flex items-center justify-between gap-0.5">
                  <span className="text-muted-foreground">Link Undangan Aktif</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {formatNumber(invitations.length)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-0.5">
                  <span className="text-muted-foreground">Verifikasi Akun</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {formatNumber(pendingDirectAccounts.length)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardDescription>Link Undangan Aktif</CardDescription>
              <CardTitle className="text-xl tabular-nums">
                {formatNumber(invitations.length)} Undangan
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2 border-t pt-3 text-xs">
                <div className="flex items-center justify-between gap-0.5">
                  <span className="text-muted-foreground">Khusus Email</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {formatNumber(emailLockedCount)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-0.5">
                  <span className="text-muted-foreground">Terbuka</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {formatNumber(openInviteCount)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <section className="flex flex-col gap-6">
        <HeadingSmall
          title="Daftar Pengurus"
          description="Role akses menentukan kewenangan sistem (terpisah dari jabatan SK DKM)."
        />

        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <InputGroup className="flex-1">
              <InputGroupAddon align="inline-start">
                <Search />
              </InputGroupAddon>
              <InputGroupInput
                type="text"
                placeholder="Cari nama, email, atau bidang tugas..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Cari pengurus"
              />
              {searchQuery && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    aria-label="Hapus pencarian pengurus"
                    onClick={() => setSearchQuery("")}
                  >
                    <X />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
            {hasActiveFilters && (
              <Button variant="outline" onClick={resetFilters}>
                <RotateCcw data-icon="inline-start" />
                <span>Reset Filter</span>
              </Button>
            )}
          </div>

          <div className="grid gap-2 sm:grid-cols-2 md:max-w-lg">
            <Select
              items={ROLE_FILTER_ITEMS}
              value={roleFilter}
              onValueChange={(v) => {
                if (v) setRoleFilter(v);
              }}
            >
              <SelectTrigger className="w-full" aria-label="Filter role akses">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>Semua Role</SelectItem>
                  {ROLE_OPTIONS.map((r: MosqueRole) => (
                    <SelectItem key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              items={STATUS_FILTER_ITEMS}
              value={statusFilter}
              onValueChange={(v) => {
                if (v) setStatusFilter(v as StatusFilter);
              }}
            >
              <SelectTrigger className="w-full" aria-label="Filter status pengurus">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="ALL">Semua Status</SelectItem>
                  <SelectItem value="ACTIVE">Aktif</SelectItem>
                  <SelectItem value="INACTIVE">Nonaktif</SelectItem>
                  <SelectItem value="MUST_CHANGE_PASSWORD">Wajib Ganti PW</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>

        <ScrollArea className="w-full rounded-xl border shadow-xs">
          <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
            {members.length === 0 ? (
              <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
                <p className="text-sm">Belum ada pengurus yang terdaftar.</p>
                <p className="text-xs text-muted-foreground">
                  Buat link undangan atau akun langsung untuk menambahkan pengurus baru.
                </p>
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
                <p className="text-sm">Tidak ada pengurus yang cocok.</p>
                <p className="text-xs text-muted-foreground">
                  Ubah kata kunci pencarian atau reset filter untuk melihat pengurus lain.
                </p>
              </div>
            ) : (
              <MembersTable
                members={filteredMembers}
                canManage={canManage}
                currentUserId={currentUserId}
                onEditAccess={setEditingMember}
                onResetPassword={setResetTarget}
                onToggleStatus={setToggleTarget}
              />
            )}
          </div>
          <ScrollBar orientation="horizontal" className="px-4" />
        </ScrollArea>
      </section>

      <Separator />

      {mode === "saas" ? (
        <section className="flex flex-col gap-6">
          <HeadingSmall
            title="Undangan & Verifikasi Tertunda"
            description="Kelola tautan undangan sekali pakai dan akun pengurus yang menunggu verifikasi email (berlaku 1 jam)."
          />
          <Tabs
            value={pendingTab}
            onValueChange={(value) => {
              if (value === "invitations" || value === "pending") {
                setPendingTab(value);
              }
            }}
            className="gap-4"
          >
            <TabsList>
              <TabsTrigger value="invitations">
                Link Undangan ({formatNumber(invitations.length)})
              </TabsTrigger>
              <TabsTrigger value="pending">
                Verifikasi Akun ({formatNumber(pendingDirectAccounts.length)})
              </TabsTrigger>
            </TabsList>
            <TabsContent value="invitations">
              <InvitationsTable slug={slug} canManage={canManage} invitations={invitations} />
            </TabsContent>
            <TabsContent value="pending">
              <PendingDirectAccountsTable
                slug={slug}
                canManage={canManage}
                items={pendingDirectAccounts}
              />
            </TabsContent>
          </Tabs>
        </section>
      ) : (
        <section className="flex flex-col gap-6">
          <HeadingSmall
            title="Link Undangan Aktif"
            description="Token undangan disimpan sebagai hash SHA-256 dan hanya berlaku satu kali."
          />
          <InvitationsTable slug={slug} canManage={canManage} invitations={invitations} />
        </section>
      )}

      <InviteDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        slug={slug}
        mosqueName={mosque.name}
        departments={departments}
        departmentItems={departmentItems}
      />

      <DirectAccountDialog
        open={directOpen}
        onOpenChange={setDirectOpen}
        slug={slug}
        mode={mode}
        departments={departments}
        departmentItems={departmentItems}
        onCreated={setCredentialResult}
        onPendingCreated={() => setPendingTab("pending")}
      />

      <EditMemberAccessDialog
        target={editingMember}
        slug={slug}
        departments={departments}
        departmentItems={departmentItems}
        onClose={() => setEditingMember(null)}
      />

      <ResetPasswordConfirmDialog
        target={resetTarget}
        slug={slug}
        onClose={() => setResetTarget(null)}
        onResult={setCredentialResult}
      />

      <ToggleMemberStatusDialog
        target={toggleTarget}
        slug={slug}
        onClose={() => setToggleTarget(null)}
      />

      <CredentialResultDialog
        result={credentialResult}
        mosqueName={mosque.name}
        onClose={() => setCredentialResult(null)}
      />
    </div>
  );
}
