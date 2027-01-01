import { useNavigate } from "@tanstack/react-router";
import { Plus, RotateCcw, Search, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { HeadingSmall } from "@/components/heading-small";
import { TablePagination } from "@/components/table-pagination";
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
  TransactionsFilterSummary,
  TransactionsPaginationMeta,
} from "@/types/keuangan";
import {
  DEFAULT_TX_PAGE_SIZE,
  TX_STATUS_LABELS,
  TX_TYPE_LABELS,
  VERIFICATION_STATUS_LABELS,
  type TxPageSize,
} from "../rules";
import type { TransaksiSearchParams } from "../schemas";
import { TransaksiDetailSheet } from "./TransaksiDetailSheet";
import { TransaksiTable } from "./TransaksiTable";
import { VerifyTransactionDialog } from "./VerifyTransactionDialog";
import { VoidTransactionDialog } from "./VoidTransactionDialog";

const ALL_FILTER = "ALL";
const SEARCH_DEBOUNCE_MS = 350;

function cleanSearchParams(
  search: TransaksiSearchParams,
  options?: { resetPage?: boolean }
): TransaksiSearchParams {
  const cleaned: TransaksiSearchParams = {};
  if (!options?.resetPage && search.page && search.page > 1) cleaned.page = search.page;
  if (search.pageSize) cleaned.pageSize = search.pageSize;
  const trimmedQ = search.q?.trim();
  if (trimmedQ) cleaned.q = trimmedQ;
  if (search.type) cleaned.type = search.type;
  if (search.fundId) cleaned.fundId = search.fundId;
  if (search.accountId) cleaned.accountId = search.accountId;
  if (search.verificationStatus) cleaned.verificationStatus = search.verificationStatus;
  if (search.status) cleaned.status = search.status;
  return cleaned;
}

export function TransaksiPage({
  slug,
  search,
  pagination,
  summary,
  canCreate,
  canEdit,
  canVoid,
  canVerify,
  isDepartmentScoped,
  transactions,
  accounts,
  funds,
}: {
  slug?: string;
  search: TransaksiSearchParams;
  pagination: TransactionsPaginationMeta;
  summary: TransactionsFilterSummary;
  canCreate: boolean;
  canEdit: boolean;
  canVoid: boolean;
  canVerify: boolean;
  isDepartmentScoped: boolean;
  transactions: FinancialTransactionItem[];
  accounts: FinancialAccountItem[];
  funds: FundItem[];
}) {
  const navigate = useNavigate();
  const searchQ = search.q ?? "";
  const [searchDraft, setSearchDraft] = useState(searchQ);
  const [prevSearchQ, setPrevSearchQ] = useState(searchQ);
  if (searchQ !== prevSearchQ) {
    setPrevSearchQ(searchQ);
    if (searchDraft.trim() === prevSearchQ) {
      setSearchDraft(searchQ);
    }
  }
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [detailTarget, setDetailTarget] = useState<FinancialTransactionItem | null>(null);
  const [voidTarget, setVoidTarget] = useState<FinancialTransactionItem | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<FinancialTransactionItem | null>(null);

  const clearPendingSearch = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const updateSearch = useCallback(
    (patch: Partial<TransaksiSearchParams>, options?: { resetPage?: boolean }) => {
      const nextSearch = cleanSearchParams({ ...search, ...patch }, options);
      if (slug) {
        void navigate({
          to: "/app/$slug/keuangan/transaksi",
          params: { slug },
          search: nextSearch,
        });
        return;
      }
      void navigate({
        to: "/app/keuangan/transaksi",
        search: nextSearch,
      });
    },
    [navigate, search, slug]
  );

  useEffect(() => {
    const trimmed = searchDraft.trim();
    if (trimmed === searchQ) {
      return;
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      updateSearch({ q: trimmed || undefined }, { resetPage: true });
    }, SEARCH_DEBOUNCE_MS);
    return clearPendingSearch;
  }, [clearPendingSearch, searchDraft, searchQ, updateSearch]);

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

  const hasActiveFilters = Boolean(
    search.q ||
    search.type ||
    search.fundId ||
    search.accountId ||
    search.verificationStatus ||
    search.status
  );

  function resetFilters() {
    clearPendingSearch();
    setSearchDraft("");
    updateSearch(
      {
        q: undefined,
        type: undefined,
        fundId: undefined,
        accountId: undefined,
        verificationStatus: undefined,
        status: undefined,
      },
      { resetPage: true }
    );
  }

  function submitSearchNow(raw: string) {
    clearPendingSearch();
    const trimmed = raw.trim();
    if (trimmed !== searchQ) {
      updateSearch({ q: trimmed || undefined }, { resetPage: true });
    }
  }

  const totalCashBalance = accounts.reduce((sum, a) => sum + a.balance, 0);

  function openCreate() {
    const clean = cleanSearchParams(search);
    if (slug) {
      void navigate({
        to: "/app/$slug/keuangan/transaksi/baru",
        params: { slug },
        search: clean,
      });
      return;
    }
    void navigate({
      to: "/app/keuangan/transaksi/baru",
      search: clean,
    });
  }

  function openEdit(tx: FinancialTransactionItem) {
    const clean = cleanSearchParams(search);
    if (slug) {
      void navigate({
        to: "/app/$slug/keuangan/transaksi/$txId/edit",
        params: { slug, txId: tx.id },
        search: clean,
      });
      return;
    }
    void navigate({
      to: "/app/keuangan/transaksi/$txId/edit",
      params: { txId: tx.id },
      search: clean,
    });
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
                  {formatNumber(summary.totalIncome)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-0.5">
                <span className="text-muted-foreground">Pengeluaran Kas (Rp)</span>
                <span className="text-sm font-semibold tabular-nums">
                  {formatNumber(summary.totalExpense)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Transaksi Ditampilkan</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {pagination.totalCount} Transaksi
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-2 border-t pt-3 text-xs">
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Terverifikasi</span>
                <span className="text-sm font-semibold tabular-nums">{summary.verifiedCount}</span>
              </div>
              <div className="col-span-2 grid gap-2">
                <div className="flex items-center justify-between gap-0.5">
                  <span className="text-muted-foreground">Belum Diverifikasi</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {summary.unverifiedCount}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-0.5">
                  <span className="text-muted-foreground">Perlu Klarifikasi</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {summary.clarificationCount}
                  </span>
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
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    submitSearchNow(searchDraft);
                  }
                }}
                aria-label="Cari transaksi"
              />
              {searchDraft && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    aria-label="Hapus pencarian"
                    onClick={() => {
                      setSearchDraft("");
                      submitSearchNow("");
                    }}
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
              value={search.type ?? ALL_FILTER}
              onValueChange={(v) => {
                if (!v) return;
                updateSearch(
                  { type: v === ALL_FILTER ? undefined : (v as TransaksiSearchParams["type"]) },
                  { resetPage: true }
                );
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
              value={search.fundId ?? ALL_FILTER}
              onValueChange={(v) => {
                if (!v) return;
                updateSearch({ fundId: v === ALL_FILTER ? undefined : v }, { resetPage: true });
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
              value={search.accountId ?? ALL_FILTER}
              onValueChange={(v) => {
                if (!v) return;
                updateSearch({ accountId: v === ALL_FILTER ? undefined : v }, { resetPage: true });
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
              value={search.verificationStatus ?? ALL_FILTER}
              onValueChange={(v) => {
                if (!v) return;
                updateSearch(
                  {
                    verificationStatus:
                      v === ALL_FILTER
                        ? undefined
                        : (v as TransaksiSearchParams["verificationStatus"]),
                  },
                  { resetPage: true }
                );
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
              value={search.status ?? ALL_FILTER}
              onValueChange={(v) => {
                if (!v) return;
                updateSearch(
                  { status: v === ALL_FILTER ? undefined : (v as TransaksiSearchParams["status"]) },
                  { resetPage: true }
                );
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
            {transactions.length === 0 ? (
              <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
                <p className="text-sm">
                  {pagination.totalCount === 0 && !hasActiveFilters
                    ? "Belum ada transaksi."
                    : "Tidak ada transaksi yang cocok."}
                </p>
                <p className="text-xs text-muted-foreground">
                  {pagination.totalCount === 0 && !hasActiveFilters
                    ? "Catat penerimaan kas, pengeluaran kas, atau mutasi dana pertama untuk memulai buku kas."
                    : "Ubah kata kunci pencarian atau reset filter untuk melihat transaksi lain."}
                </p>
              </div>
            ) : (
              <TransaksiTable
                transactions={transactions}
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

        {pagination.totalCount > 0 && (
          <TablePagination
            page={pagination.page}
            pageSize={pagination.pageSize}
            totalCount={pagination.totalCount}
            totalPages={pagination.totalPages}
            startItem={pagination.startItem}
            endItem={pagination.endItem}
            itemLabel="transaksi"
            onPageChange={(p) => updateSearch({ page: p === 1 ? undefined : p })}
            onPageSizeChange={(ps) =>
              updateSearch(
                { pageSize: ps === DEFAULT_TX_PAGE_SIZE ? undefined : (ps as TxPageSize) },
                { resetPage: true }
              )
            }
          />
        )}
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

      <VoidTransactionDialog target={voidTarget} slug={slug} onClose={() => setVoidTarget(null)} />

      <VerifyTransactionDialog
        target={verifyTarget}
        slug={slug}
        onClose={() => setVerifyTarget(null)}
      />
    </div>
  );
}
