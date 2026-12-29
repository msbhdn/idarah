import { Plus } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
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
import { formatRupiah } from "@/lib/format";
import type {
  FinancialAccountItem,
  FinancialTransactionItem,
  FundItem,
  LinkableWorkProgramOption,
  TransactionCategoryItem,
} from "@/types/keuangan";
import { TX_STATUS_LABELS, TX_TYPE_LABELS, VERIFICATION_STATUS_LABELS } from "../rules";
import { TransaksiFormDialog } from "./TransaksiFormDialog";
import { TransaksiTable } from "./TransaksiTable";
import { VerifyTransactionDialog } from "./VerifyTransactionDialog";
import { VoidTransactionDialog } from "./VoidTransactionDialog";

const ALL_FILTER = "ALL";

export function TransaksiPage({
  slug,
  canCreate,
  canEdit,
  canVoid,
  canVerify,
  isDepartmentScoped,
  transactions,
  accounts,
  funds,
  categories,
  workPrograms,
}: {
  slug?: string;
  canCreate: boolean;
  canEdit: boolean;
  canVoid: boolean;
  canVerify: boolean;
  isDepartmentScoped: boolean;
  transactions: FinancialTransactionItem[];
  accounts: FinancialAccountItem[];
  funds: FundItem[];
  categories: TransactionCategoryItem[];
  workPrograms: LinkableWorkProgramOption[];
}) {
  const [typeFilter, setTypeFilter] = useState<string>(ALL_FILTER);
  const [fundFilter, setFundFilter] = useState<string>(ALL_FILTER);
  const [accountFilter, setAccountFilter] = useState<string>(ALL_FILTER);
  const [verificationFilter, setVerificationFilter] = useState<string>(ALL_FILTER);
  const [statusFilter, setStatusFilter] = useState<string>(ALL_FILTER);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<FinancialTransactionItem | null>(null);
  const [voidTarget, setVoidTarget] = useState<FinancialTransactionItem | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<FinancialTransactionItem | null>(null);

  const typeFilterItems: Record<string, string> = {
    [ALL_FILTER]: "Semua Jenis",
    ...TX_TYPE_LABELS,
  };
  const fundFilterItems: Record<string, string> = {
    [ALL_FILTER]: "Semua Pos Dana",
    ...Object.fromEntries(funds.map((f) => [f.id, f.name])),
  };
  const accountFilterItems: Record<string, string> = {
    [ALL_FILTER]: "Semua Akun",
    ...Object.fromEntries(accounts.map((a) => [a.id, a.name])),
  };
  const verificationFilterItems: Record<string, string> = {
    [ALL_FILTER]: "Semua Verifikasi",
    ...VERIFICATION_STATUS_LABELS,
  };
  const statusFilterItems: Record<string, string> = {
    [ALL_FILTER]: "Semua Status",
    ...TX_STATUS_LABELS,
  };

  const filtered = transactions.filter((tx) => {
    if (typeFilter !== ALL_FILTER && tx.type !== typeFilter) return false;
    if (
      fundFilter !== ALL_FILTER &&
      tx.fundId !== fundFilter &&
      tx.destinationFundId !== fundFilter
    ) {
      return false;
    }
    if (
      accountFilter !== ALL_FILTER &&
      tx.accountId !== accountFilter &&
      tx.destinationAccountId !== accountFilter
    ) {
      return false;
    }
    if (verificationFilter !== ALL_FILTER && tx.verificationStatus !== verificationFilter) {
      return false;
    }
    if (statusFilter !== ALL_FILTER && tx.status !== statusFilter) return false;
    return true;
  });

  const totalCashBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
  const postedFiltered = filtered.filter((tx) => tx.status === "POSTED");
  const totalIncome = postedFiltered
    .filter((tx) => tx.type === "INCOME")
    .reduce((sum, tx) => sum + tx.amount, 0);
  const totalExpense = postedFiltered
    .filter((tx) => tx.type === "EXPENSE")
    .reduce((sum, tx) => sum + tx.amount, 0);
  const unverifiedCount = postedFiltered.filter(
    (tx) => tx.verificationStatus !== "VERIFIED"
  ).length;

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(tx: FinancialTransactionItem) {
    setEditing(tx);
    setFormOpen(true);
  }

  const canCreateNow =
    canCreate && accounts.some((a) => a.isActive) && funds.some((f) => f.isActive);

  return (
    <div className="flex flex-col gap-4">
      {isDepartmentScoped && (
        <Alert>
          Tampilan terbatas untuk Koordinator Bidang: hanya transaksi yang ditautkan ke Program
          Kerja bidang Anda yang ditampilkan.
        </Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Saldo Kas</CardDescription>
            <CardTitle className={`text-xl ${totalCashBalance < 0 ? "text-destructive" : ""}`}>
              {formatRupiah(totalCashBalance)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pemasukan Tercatat</CardDescription>
            <CardTitle className="text-xl">{formatRupiah(totalIncome)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pengeluaran Tercatat</CardDescription>
            <CardTitle className="text-xl">{formatRupiah(totalExpense)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Belum Diverifikasi</CardDescription>
            <CardTitle className="text-2xl">{unverifiedCount}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>Buku Kas &amp; Daftar Transaksi</CardTitle>
            <CardDescription>
              Pencatatan pemasukan, pengeluaran, mutasi antar akun/pos dana, dan verifikasi
              pengawas.
            </CardDescription>
          </div>
          {canCreate && (
            <Button size="sm" onClick={openCreate} disabled={!canCreateNow}>
              <Plus data-icon="inline-start" />
              <span>Catat Transaksi</span>
            </Button>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            <Select
              items={typeFilterItems}
              value={typeFilter}
              onValueChange={(v) => {
                if (v) setTypeFilter(v);
              }}
            >
              <SelectTrigger size="sm" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>Semua Jenis</SelectItem>
                  <SelectItem value="INCOME">{TX_TYPE_LABELS.INCOME}</SelectItem>
                  <SelectItem value="EXPENSE">{TX_TYPE_LABELS.EXPENSE}</SelectItem>
                  <SelectItem value="TRANSFER">{TX_TYPE_LABELS.TRANSFER}</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              items={fundFilterItems}
              value={fundFilter}
              onValueChange={(v) => {
                if (v) setFundFilter(v);
              }}
            >
              <SelectTrigger size="sm" className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>Semua Pos Dana</SelectItem>
                  {funds.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              items={accountFilterItems}
              value={accountFilter}
              onValueChange={(v) => {
                if (v) setAccountFilter(v);
              }}
            >
              <SelectTrigger size="sm" className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>Semua Akun</SelectItem>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              items={verificationFilterItems}
              value={verificationFilter}
              onValueChange={(v) => {
                if (v) setVerificationFilter(v);
              }}
            >
              <SelectTrigger size="sm" className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>Semua Verifikasi</SelectItem>
                  <SelectItem value="UNVERIFIED">
                    {VERIFICATION_STATUS_LABELS.UNVERIFIED}
                  </SelectItem>
                  <SelectItem value="VERIFIED">{VERIFICATION_STATUS_LABELS.VERIFIED}</SelectItem>
                  <SelectItem value="NEEDS_CLARIFICATION">
                    {VERIFICATION_STATUS_LABELS.NEEDS_CLARIFICATION}
                  </SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              items={statusFilterItems}
              value={statusFilter}
              onValueChange={(v) => {
                if (v) setStatusFilter(v);
              }}
            >
              <SelectTrigger size="sm" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>Semua Status</SelectItem>
                  <SelectItem value="POSTED">{TX_STATUS_LABELS.POSTED}</SelectItem>
                  <SelectItem value="VOIDED">{TX_STATUS_LABELS.VOIDED}</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          {canCreate && !canCreateNow && (
            <Alert>
              Pastikan terdapat minimal 1 akun kas aktif dan 1 pos dana aktif sebelum mencatat
              transaksi.
            </Alert>
          )}

          {filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada transaksi yang cocok.</p>
          ) : (
            <TransaksiTable
              transactions={filtered}
              canEdit={canEdit}
              canVoid={canVoid}
              canVerify={canVerify}
              onEdit={openEdit}
              onVoid={setVoidTarget}
              onVerify={setVerifyTarget}
            />
          )}
        </CardContent>
      </Card>

      <TransaksiFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        slug={slug}
        editing={editing}
        accounts={accounts}
        funds={funds}
        categories={categories}
        workPrograms={workPrograms}
      />

      <VoidTransactionDialog target={voidTarget} slug={slug} onClose={() => setVoidTarget(null)} />

      <VerifyTransactionDialog
        target={verifyTarget}
        slug={slug}
        onClose={() => setVerifyTarget(null)}
      />
    </div>
  );
}
