import { Plus, Search, X } from "lucide-react";
import { useState } from "react";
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
import { formatRupiah } from "@/lib/format";
import type { FinancialAccountItem } from "@/types/keuangan";
import { ACCOUNT_TYPE_LABELS } from "../rules";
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
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<FinancialAccountItem | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = accounts.filter((a) => {
    if (!normalizedQuery) return true;
    const haystack = [a.name, a.accountNumber, a.accountHolder, ACCOUNT_TYPE_LABELS[a.accountType]]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const totalBalance = filtered.reduce((sum, a) => sum + a.balance, 0);
  const cashBalance = filtered
    .filter((a) => a.accountType === "CASH")
    .reduce((sum, a) => sum + a.balance, 0);
  const bankBalance = filtered
    .filter((a) => a.accountType === "BANK")
    .reduce((sum, a) => sum + a.balance, 0);
  const ewalletBalance = filtered
    .filter((a) => a.accountType === "EWALLET")
    .reduce((sum, a) => sum + a.balance, 0);
  const activeCount = filtered.filter((a) => a.isActive).length;
  const inactiveCount = filtered.length - activeCount;

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(account: FinancialAccountItem) {
    setEditing(account);
    setDialogOpen(true);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>Total Saldo Semua Akun</CardDescription>
            <CardTitle
              className={`text-xl tabular-nums ${totalBalance < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(totalBalance)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-2 border-t pt-3 text-xs">
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Kas Tunai</span>
                <span
                  className={`text-sm font-semibold tabular-nums ${
                    cashBalance < 0 ? "text-destructive" : ""
                  }`}
                >
                  {formatRupiah(cashBalance)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Bank</span>
                <span
                  className={`text-sm font-semibold tabular-nums ${
                    bankBalance < 0 ? "text-destructive" : ""
                  }`}
                >
                  {formatRupiah(bankBalance)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">E-Wallet</span>
                <span
                  className={`text-sm font-semibold tabular-nums ${
                    ewalletBalance < 0 ? "text-destructive" : ""
                  }`}
                >
                  {formatRupiah(ewalletBalance)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Total Akun Kas</CardDescription>
            <CardTitle className="text-xl tabular-nums">{filtered.length} Akun</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2 border-t pt-3 text-xs">
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Aktif</span>
                <span className="text-sm font-semibold tabular-nums">{activeCount}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Nonaktif</span>
                <span className="text-sm font-semibold tabular-nums">{inactiveCount}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <HeadingSmall
            title="Daftar Akun Kas & Bank"
            description="Saldo akun dihitung otomatis dari seluruh transaksi berstatus Tercatat (Posted)."
          />
          {canManage && (
            <Button onClick={openCreate}>
              <Plus data-icon="inline-start" />
              <span>Tambah Akun</span>
            </Button>
          )}
        </div>

        <InputGroup className="w-full">
          <InputGroupAddon align="inline-start">
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="text"
            placeholder="Cari nama akun, nomor rekening, atau atas nama..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Cari akun kas"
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

        <ScrollArea className="w-full rounded-xl border shadow-xs">
          <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
            {filtered.length === 0 ? (
              <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
                <p className="text-sm">
                  {accounts.length === 0
                    ? "Belum ada akun kas atau bank."
                    : "Tidak ada akun kas yang cocok."}
                </p>
                <p className="text-xs text-muted-foreground">
                  {accounts.length === 0
                    ? "Tambahkan akun kas tunai, bank, atau e-wallet untuk mulai mencatat transaksi."
                    : "Ubah kata kunci pencarian untuk melihat akun lainnya."}
                </p>
              </div>
            ) : (
              <AkunTable accounts={filtered} canManage={canManage} onEdit={openEdit} />
            )}
          </div>
          <ScrollBar orientation="horizontal" className="px-4" />
        </ScrollArea>
      </div>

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
