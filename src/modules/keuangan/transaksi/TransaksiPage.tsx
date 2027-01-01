import { Plus, RotateCcw, Search, X } from "lucide-react";
import { useState } from "react";
import { HeadingSmall } from "@/components/heading-small";
import { Alert } from "@/components/ui/alert";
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
import { formatNumber, formatRupiah } from "@/lib/format";
import type {
  FinancialAccountItem,
  FinancialTransactionItem,
  FundItem,
  LinkableWorkProgramOption,
  TransactionCategoryItem,
} from "@/types/keuangan";
import { TX_STATUS_LABELS, TX_TYPE_LABELS, VERIFICATION_STATUS_LABELS } from "../rules";
import { TransaksiDetailSheet } from "./TransaksiDetailSheet";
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
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>(ALL_FILTER);
  const [fundFilter, setFundFilter] = useState<string>(ALL_FILTER);
  const [accountFilter, setAccountFilter] = useState<string>(ALL_FILTER);
  const [verificationFilter, setVerificationFilter] = useState<string>(ALL_FILTER);
  const [statusFilter, setStatusFilter] = useState<string>(ALL_FILTER);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<FinancialTransactionItem | null>(null);
  const [detailTarget, setDetailTarget] = useState<FinancialTransactionItem | null>(null);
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

  const normalizedQuery = searchQuery.trim().toLowerCase();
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
    if (normalizedQuery) {
      const haystack = [
        tx.txNumber,
        tx.description,
        tx.counterpartyName,
        tx.workProgramTitle,
        tx.accountName,
        tx.destinationAccountName,
        tx.fundName,
        tx.destinationFundName,
        tx.categoryName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const hasActiveFilters =
    normalizedQuery.length > 0 ||
    typeFilter !== ALL_FILTER ||
    fundFilter !== ALL_FILTER ||
    accountFilter !== ALL_FILTER ||
    verificationFilter !== ALL_FILTER ||
    statusFilter !== ALL_FILTER;

  function resetFilters() {
    setSearchQuery("");
    setTypeFilter(ALL_FILTER);
    setFundFilter(ALL_FILTER);
    setAccountFilter(ALL_FILTER);
    setVerificationFilter(ALL_FILTER);
    setStatusFilter(ALL_FILTER);
  }

  const totalCashBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
  const postedFiltered = filtered.filter((tx) => tx.status === "POSTED");
  const totalIncome = postedFiltered
    .filter((tx) => tx.type === "INCOME")
    .reduce((sum, tx) => sum + tx.amount, 0);
  const totalExpense = postedFiltered
    .filter((tx) => tx.type === "EXPENSE")
    .reduce((sum, tx) => sum + tx.amount, 0);
  const verifiedCount = postedFiltered.filter((tx) => tx.verificationStatus === "VERIFIED").length;
  const unverifiedCount = postedFiltered.filter(
    (tx) => tx.verificationStatus === "UNVERIFIED"
  ).length;
  const clarificationCount = postedFiltered.filter(
    (tx) => tx.verificationStatus === "NEEDS_CLARIFICATION"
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
    <div className="flex flex-col gap-6">
      {isDepartmentScoped && (
        <Alert>
          Tampilan terbatas untuk Koordinator Bidang: hanya transaksi yang ditautkan ke Program
          Kerja bidang Anda yang ditampilkan.
        </Alert>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>Total Saldo Kas</CardDescription>
            <CardTitle
              className={`text-xl tabular-nums ${totalCashBalance < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(totalCashBalance)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 border-t pt-3 text-xs">
              <div className="flex items-center justify-between gap-0.5">
                <span className="text-muted-foreground">Penerimaan Kas (Rp)</span>
                <span className="text-sm font-semibold tabular-nums">
                  {formatNumber(totalIncome)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-0.5">
                <span className="text-muted-foreground">Pengeluaran Kas (Rp)</span>
                <span className="text-sm font-semibold tabular-nums">
                  {formatNumber(totalExpense)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Transaksi Ditampilkan</CardDescription>
            <CardTitle className="text-xl tabular-nums">{filtered.length} Transaksi</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-2 border-t pt-3 text-xs">
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Terverifikasi</span>
                <span className="text-sm font-semibold tabular-nums">{verifiedCount}</span>
              </div>
              <div className="col-span-2 grid gap-2">
                <div className="flex items-center justify-between gap-0.5">
                  <span className="text-muted-foreground">Belum Diverifikasi</span>
                  <span className="text-sm font-semibold tabular-nums">{unverifiedCount}</span>
                </div>
                <div className="flex items-center justify-between gap-0.5">
                  <span className="text-muted-foreground">Perlu Klarifikasi</span>
                  <span className="text-sm font-semibold tabular-nums">{clarificationCount}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <HeadingSmall
            title="Buku Kas & Daftar Transaksi"
            description="Pencatatan penerimaan kas, pengeluaran kas, mutasi antar akun/pos dana, dan verifikasi pengawas."
          />
          {canCreate && (
            <Button onClick={openCreate} disabled={!canCreateNow}>
              <Plus data-icon="inline-start" />
              <span>Catat Transaksi</span>
            </Button>
          )}
        </div>

        {canCreate && !canCreateNow && (
          <Alert>
            Pastikan terdapat minimal 1 akun kas aktif dan 1 pos dana aktif sebelum mencatat
            transaksi.
          </Alert>
        )}

        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <InputGroup className="flex-1">
              <InputGroupAddon align="inline-start">
                <Search />
              </InputGroupAddon>
              <InputGroupInput
                type="text"
                placeholder="Cari nomor, keterangan, donatur, akun, pos dana, atau kategori..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Cari transaksi"
              />
              {searchQuery && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    aria-label="Hapus pencarian"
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

          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
            <Select
              items={typeFilterItems}
              value={typeFilter}
              onValueChange={(v) => {
                if (v) setTypeFilter(v);
              }}
            >
              <SelectTrigger className="w-full" aria-label="Filter jenis transaksi">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>
                    <span className="max-w-full whitespace-normal">Semua Jenis</span>
                  </SelectItem>
                  <SelectItem value="INCOME">
                    <span className="max-w-full whitespace-normal">{TX_TYPE_LABELS.INCOME}</span>
                  </SelectItem>
                  <SelectItem value="EXPENSE">
                    <span className="max-w-full whitespace-normal">{TX_TYPE_LABELS.EXPENSE}</span>
                  </SelectItem>
                  <SelectItem value="TRANSFER">
                    <span className="max-w-full whitespace-normal">{TX_TYPE_LABELS.TRANSFER}</span>
                  </SelectItem>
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
              <SelectTrigger className="w-full" aria-label="Filter pos dana">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>
                    <span className="max-w-full whitespace-normal">Semua Pos Dana</span>
                  </SelectItem>
                  {funds.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      <span className="max-w-full whitespace-normal">{f.name}</span>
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
              <SelectTrigger className="w-full" aria-label="Filter akun kas">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>
                    <span className="max-w-full whitespace-normal">Semua Akun</span>
                  </SelectItem>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      <span className="max-w-full whitespace-normal">{a.name}</span>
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
              <SelectTrigger className="w-full" aria-label="Filter status verifikasi">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>
                    <span className="max-w-full whitespace-normal">Semua Verifikasi</span>
                  </SelectItem>
                  <SelectItem value="UNVERIFIED">
                    <span className="max-w-full whitespace-normal">
                      {VERIFICATION_STATUS_LABELS.UNVERIFIED}
                    </span>
                  </SelectItem>
                  <SelectItem value="VERIFIED">
                    <span className="max-w-full whitespace-normal">
                      {VERIFICATION_STATUS_LABELS.VERIFIED}
                    </span>
                  </SelectItem>
                  <SelectItem value="NEEDS_CLARIFICATION">
                    <span className="max-w-full whitespace-normal">
                      {VERIFICATION_STATUS_LABELS.NEEDS_CLARIFICATION}
                    </span>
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
              <SelectTrigger className="w-full" aria-label="Filter status transaksi">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_FILTER}>
                    <span className="max-w-full whitespace-normal">Semua Status</span>
                  </SelectItem>
                  <SelectItem value="POSTED">
                    <span className="max-w-full whitespace-normal">{TX_STATUS_LABELS.POSTED}</span>
                  </SelectItem>
                  <SelectItem value="VOIDED">
                    <span className="max-w-full whitespace-normal">{TX_STATUS_LABELS.VOIDED}</span>
                  </SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>

        <ScrollArea className="w-full rounded-xl border shadow-xs">
          <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
            {filtered.length === 0 ? (
              <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
                <p className="text-sm">
                  {transactions.length === 0
                    ? "Belum ada transaksi."
                    : "Tidak ada transaksi yang cocok."}
                </p>
                <p className="text-xs text-muted-foreground">
                  {transactions.length === 0
                    ? "Catat penerimaan kas, pengeluaran kas, atau mutasi dana pertama untuk memulai buku kas."
                    : "Ubah kata kunci pencarian atau reset filter untuk melihat transaksi lain."}
                </p>
              </div>
            ) : (
              <TransaksiTable
                transactions={filtered}
                canEdit={canEdit}
                canVoid={canVoid}
                canVerify={canVerify}
                onViewDetail={setDetailTarget}
                onEdit={openEdit}
                onVoid={setVoidTarget}
                onVerify={setVerifyTarget}
              />
            )}
          </div>
          <ScrollBar orientation="horizontal" className="px-4" />
        </ScrollArea>
      </div>

      <TransaksiDetailSheet
        transaction={detailTarget}
        canEdit={canEdit}
        canVoid={canVoid}
        canVerify={canVerify}
        onClose={() => setDetailTarget(null)}
        onEdit={(tx) => {
          setDetailTarget(null);
          openEdit(tx);
        }}
        onVoid={(tx) => {
          setDetailTarget(null);
          setVoidTarget(tx);
        }}
        onVerify={(tx) => {
          setDetailTarget(null);
          setVerifyTarget(tx);
        }}
      />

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
