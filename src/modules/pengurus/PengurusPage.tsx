import { Link2, UserPlus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { PengurusPageProps } from "@/types/pengurus";
import { CredentialResultDialog, type CredentialResult } from "./CredentialResultDialog";
import { DirectAccountDialog } from "./DirectAccountDialog";
import { InvitationsTable } from "./InvitationsTable";
import { InviteDialog } from "./InviteDialog";
import { MembersTable, NO_DEPARTMENT_VALUE } from "./MembersTable";

export function PengurusPage({
  slug,
  mosque,
  canManage,
  currentUserId,
  departments,
  members,
  invitations,
}: PengurusPageProps) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const [directOpen, setDirectOpen] = useState(false);
  const [credentialResult, setCredentialResult] = useState<CredentialResult | null>(null);

  const departmentItems: Record<string, string> = {
    [NO_DEPARTMENT_VALUE]: "Belum ditugaskan",
    ...Object.fromEntries(departments.map((d) => [d.id, d.name])),
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Pengurus &amp; Undangan</h2>
          <p className="text-sm text-muted-foreground">
            Kelola hak akses pengurus {mosque.name} tanpa wajib server email/SMTP.
          </p>
        </div>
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

      <MembersTable
        slug={slug}
        canManage={canManage}
        currentUserId={currentUserId}
        departments={departments}
        departmentItems={departmentItems}
        members={members}
        onResetPasswordResult={setCredentialResult}
      />

      <InvitationsTable slug={slug} canManage={canManage} invitations={invitations} />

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
        departments={departments}
        departmentItems={departmentItems}
        onCreated={setCredentialResult}
      />

      <CredentialResultDialog
        result={credentialResult}
        mosqueName={mosque.name}
        onClose={() => setCredentialResult(null)}
      />
    </div>
  );
}
