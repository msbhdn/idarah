import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatRupiah } from "@/lib/format";
import type { FinancialAccountItem } from "@/types/keuangan";
import { AkunFormDialog, type ActiveFundOption } from "./AkunFormDialog";
import { AkunTable } from "./AkunTable";

export function AkunPage({
  slug,
  canManage,
  accounts,
  activeFunds,
}: {
  slug?: string;
  canManage: boolean;
  accounts: FinancialAccountItem[];
  activeFunds: ActiveFundOption[];
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<FinancialAccountItem | null>(null);

  const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
  const activeCount = accounts.filter((a) => a.isActive).length;

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(account: FinancialAccountItem) {
    setEditing(account);
    setDialogOpen(true);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Saldo Semua Akun</CardDescription>
            <CardTitle className={`text-xl ${totalBalance < 0 ? "text-destructive" : ""}`}>
              {formatRupiah(totalBalance)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Akun Aktif</CardDescription>
            <CardTitle className="text-2xl">{activeCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Akun</CardDescription>
            <CardTitle className="text-2xl">{accounts.length}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>Daftar Akun Kas &amp; Bank</CardTitle>
            <CardDescription>
              Saldo akun dihitung otomatis dari seluruh transaksi berstatus Tercatat (Posted).
            </CardDescription>
          </div>
          {canManage && (
            <Button size="sm" onClick={openCreate}>
              <Plus data-icon="inline-start" />
              <span>Tambah Akun</span>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {accounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada akun kas atau bank yang terdaftar.
            </p>
          ) : (
            <AkunTable accounts={accounts} canManage={canManage} onEdit={openEdit} />
          )}
        </CardContent>
      </Card>

      <AkunFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        slug={slug}
        editing={editing}
        activeFunds={activeFunds}
      />
    </div>
  );
}
