import { Pencil, Plus, Search, X } from "lucide-react";
import { useState } from "react";
import { HeadingSmall } from "@/components/heading-small";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { TxCategoryType } from "@/db/schema/keuangan";
import { formatNumber, formatRupiah } from "@/lib/format";
import type { FundItem, TransactionCategoryItem } from "@/types/keuangan";
import { FUND_RESTRICTION_LABELS } from "../rules";
import { CategoryFormDialog } from "./CategoryFormDialog";
import { FundFormDialog } from "./FundFormDialog";

export function DanaKategoriPage({
  slug,
  canManage,
  funds,
  categories,
}: {
  slug?: string;
  canManage: boolean;
  funds: FundItem[];
  categories: TransactionCategoryItem[];
}) {
  const [fundSearch, setFundSearch] = useState("");
  const [categorySearch, setCategorySearch] = useState("");

  const [fundDialogOpen, setFundDialogOpen] = useState(false);
  const [editingFund, setEditingFund] = useState<FundItem | null>(null);

  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<TransactionCategoryItem | null>(null);
  const [defaultCatType, setDefaultCatType] = useState<TxCategoryType>("INCOME");

  const totalUnrestricted = funds
    .filter((f) => f.restrictionType === "UNRESTRICTED")
    .reduce((sum, f) => sum + f.balance, 0);
  const totalRestricted = funds
    .filter((f) => f.restrictionType === "RESTRICTED")
    .reduce((sum, f) => sum + f.balance, 0);
  const grandTotal = totalUnrestricted + totalRestricted;
  const activeFundCount = funds.filter((f) => f.isActive).length;

  const incomeCategories = categories.filter((c) => c.type === "INCOME");
  const expenseCategories = categories.filter((c) => c.type === "EXPENSE");

  const normalizedFundQuery = fundSearch.trim().toLowerCase();
  const filteredFunds = normalizedFundQuery
    ? funds.filter((f) =>
        [f.name, f.description, FUND_RESTRICTION_LABELS[f.restrictionType]]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(normalizedFundQuery)
      )
    : funds;

  const normalizedCategoryQuery = categorySearch.trim().toLowerCase();
  const filteredIncomeCategories = normalizedCategoryQuery
    ? incomeCategories.filter((c) => c.name.toLowerCase().includes(normalizedCategoryQuery))
    : incomeCategories;
  const filteredExpenseCategories = normalizedCategoryQuery
    ? expenseCategories.filter((c) => c.name.toLowerCase().includes(normalizedCategoryQuery))
    : expenseCategories;

  function openCreateFund() {
    setEditingFund(null);
    setFundDialogOpen(true);
  }

  function openEditFund(fund: FundItem) {
    setEditingFund(fund);
    setFundDialogOpen(true);
  }

  function openCreateCategory(type: TxCategoryType) {
    setEditingCat(null);
    setDefaultCatType(type);
    setCatDialogOpen(true);
  }

  function openEditCategory(cat: TransactionCategoryItem) {
    setEditingCat(cat);
    setDefaultCatType(cat.type);
    setCatDialogOpen(true);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>Grand Total Saldo</CardDescription>
            <CardTitle
              className={`text-xl tabular-nums ${grandTotal < 0 ? "text-destructive" : ""}`}
            >
              {formatRupiah(grandTotal)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 border-t pt-3 text-xs">
              <div className="flex items-center justify-between gap-0.5">
                <span className="text-muted-foreground">Dana Tidak Terikat (Rp)</span>
                <span
                  className={`text-sm font-semibold tabular-nums ${
                    totalUnrestricted < 0 ? "text-destructive" : ""
                  }`}
                >
                  {formatNumber(totalUnrestricted)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-0.5">
                <span className="text-muted-foreground">Dana Terikat (Rp)</span>
                <span
                  className={`text-sm font-semibold tabular-nums ${
                    totalRestricted < 0 ? "text-destructive" : ""
                  }`}
                >
                  {formatNumber(totalRestricted)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Pos Dana &amp; Kategori</CardDescription>
            <CardTitle className="text-xl tabular-nums">{funds.length} Pos Dana</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-2 border-t pt-3 text-xs">
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Pos Aktif</span>
                <span className="text-sm font-semibold tabular-nums">{activeFundCount}</span>
              </div>
              <div className="col-span-2 grid gap-2">
                <div className="flex items-center justify-between gap-0.5">
                  <span className="text-muted-foreground">Kategori Penerimaan</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {incomeCategories.length}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-0.5">
                  <span className="text-muted-foreground">Kategori Pengeluaran</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {expenseCategories.length}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <HeadingSmall
            title="Pos Dana (ISAK 35)"
            description="Pemisahan saldo dana operasional (Tidak Terikat) dan dana amanah khusus (Terikat)."
          />
          {canManage && (
            <Button onClick={openCreateFund}>
              <Plus data-icon="inline-start" />
              <span>Tambah Pos Dana</span>
            </Button>
          )}
        </div>

        <InputGroup>
          <InputGroupAddon align="inline-start">
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="text"
            placeholder="Cari nama pos dana, klasifikasi, atau keterangan..."
            value={fundSearch}
            onChange={(e) => setFundSearch(e.target.value)}
            aria-label="Cari pos dana"
          />
          {fundSearch && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                aria-label="Hapus pencarian pos dana"
                onClick={() => setFundSearch("")}
              >
                <X />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>

        <ScrollArea className="w-full rounded-xl border shadow-xs">
          <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
            {funds.length === 0 ? (
              <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
                <p className="text-sm">Belum ada pos dana yang terdaftar.</p>
                <p className="text-xs text-muted-foreground">
                  Tambahkan pos dana untuk memisahkan saldo operasional dan dana amanah.
                </p>
              </div>
            ) : filteredFunds.length === 0 ? (
              <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
                <p className="text-sm">Tidak ada pos dana yang cocok.</p>
                <p className="text-xs text-muted-foreground">
                  Ubah kata kunci pencarian untuk melihat pos dana lainnya.
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-48">Nama Pos Dana</TableHead>
                    <TableHead className="min-w-36">Klasifikasi</TableHead>
                    <TableHead className="min-w-40">Keterangan</TableHead>
                    <TableHead className="min-w-30 text-right">Saldo (Rp)</TableHead>
                    <TableHead className="w-24">Status</TableHead>
                    {canManage && <TableHead className="w-20 text-right">Aksi</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredFunds.map((fund) => (
                    <TableRow key={fund.id} className={fund.isActive ? "" : "opacity-65"}>
                      <TableCell className="max-w-xs whitespace-normal font-medium">
                        {fund.name}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={fund.restrictionType === "RESTRICTED" ? "secondary" : "outline"}
                        >
                          {FUND_RESTRICTION_LABELS[fund.restrictionType]}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-50 whitespace-normal text-xs text-muted-foreground">
                        {fund.description || "-"}
                      </TableCell>
                      <TableCell
                        className={`text-right font-medium tabular-nums ${
                          fund.balance < 0 ? "text-destructive" : ""
                        }`}
                      >
                        {formatNumber(fund.balance)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={fund.isActive ? "default" : "secondary"}>
                          {fund.isActive ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </TableCell>
                      {canManage && (
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => openEditFund(fund)}
                            aria-label={`Edit pos dana ${fund.name}`}
                          >
                            <Pencil data-icon="inline-start" />
                            <span>Edit</span>
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
          <ScrollBar orientation="horizontal" className="px-4" />
        </ScrollArea>
      </section>

      <Separator />

      <section className="flex flex-col gap-6">
        <HeadingSmall
          title="Kategori Transaksi"
          description="Kelola kategori penerimaan kas dan pengeluaran kas untuk klasifikasi buku kas."
        />

        <InputGroup>
          <InputGroupAddon align="inline-start">
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="text"
            placeholder="Cari nama kategori penerimaan atau pengeluaran..."
            value={categorySearch}
            onChange={(e) => setCategorySearch(e.target.value)}
            aria-label="Cari kategori transaksi"
          />
          {categorySearch && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                aria-label="Hapus pencarian kategori"
                onClick={() => setCategorySearch("")}
              >
                <X />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>

        <div className="grid gap-6 lg:grid-cols-2">
          <CategoryColumn
            title="Kategori Penerimaan"
            subtitle="Sumber penerimaan kas dan infaq/donasi."
            totalCount={incomeCategories.length}
            categories={filteredIncomeCategories}
            canManage={canManage}
            onCreate={() => openCreateCategory("INCOME")}
            onEdit={openEditCategory}
          />
          <CategoryColumn
            title="Kategori Pengeluaran"
            subtitle="Pos belanja operasional, dakwah, dan penyaluran."
            totalCount={expenseCategories.length}
            categories={filteredExpenseCategories}
            canManage={canManage}
            onCreate={() => openCreateCategory("EXPENSE")}
            onEdit={openEditCategory}
          />
        </div>
      </section>

      <FundFormDialog
        open={fundDialogOpen}
        onOpenChange={setFundDialogOpen}
        slug={slug}
        editing={editingFund}
      />

      <CategoryFormDialog
        open={catDialogOpen}
        onOpenChange={setCatDialogOpen}
        slug={slug}
        editing={editingCat}
        defaultType={defaultCatType}
      />
    </div>
  );
}

function CategoryColumn({
  title,
  subtitle,
  totalCount,
  categories,
  canManage,
  onCreate,
  onEdit,
}: {
  title: string;
  subtitle: string;
  totalCount: number;
  categories: TransactionCategoryItem[];
  canManage: boolean;
  onCreate: () => void;
  onEdit: (cat: TransactionCategoryItem) => void;
}) {
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="text-xs text-muted-foreground">
            {subtitle} ({totalCount})
          </p>
        </div>
        {canManage && (
          <Button variant="outline" size="xs" onClick={onCreate} className="shrink-0">
            <Plus data-icon="inline-start" />
            <span>Tambah</span>
          </Button>
        )}
      </div>

      {totalCount === 0 ? (
        <div className="grid gap-0.5 px-6 py-6 text-center">
          <p className="text-sm">Belum ada kategori.</p>
          <p className="text-xs text-muted-foreground">
            Tambahkan kategori untuk mulai mengelompokkan transaksi buku kas.
          </p>
        </div>
      ) : categories.length === 0 ? (
        <div className="grid gap-0.5 px-6 py-6 text-center">
          <p className="text-sm">Tidak ada kategori yang cocok.</p>
          <p className="text-xs text-muted-foreground">
            Ubah kata kunci pencarian untuk melihat kategori lainnya.
          </p>
        </div>
      ) : (
        <div className="divide-y">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className={`flex items-center justify-between gap-2 px-4 py-2.5 ${
                cat.isActive ? "" : "opacity-60"
              }`}
            >
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="text-sm font-medium">{cat.name}</span>
                {cat.isDefault && <Badge variant="outline">Bawaan</Badge>}
                {!cat.isActive && <Badge variant="secondary">Nonaktif</Badge>}
              </div>
              {canManage && (
                <Button
                  variant="outline"
                  size="xs"
                  className="shrink-0"
                  onClick={() => onEdit(cat)}
                  aria-label={`Edit kategori ${cat.name}`}
                >
                  <Pencil data-icon="inline-start" />
                  <span>Edit</span>
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
