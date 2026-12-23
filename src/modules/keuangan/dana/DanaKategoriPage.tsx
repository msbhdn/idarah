import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { TxCategoryType } from "@/db/schema/keuangan";
import { formatRupiah } from "@/lib/format";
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

  const incomeCategories = categories.filter((c) => c.type === "INCOME");
  const expenseCategories = categories.filter((c) => c.type === "EXPENSE");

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
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Dana Tidak Terikat</CardDescription>
            <CardTitle className={`text-xl ${totalUnrestricted < 0 ? "text-destructive" : ""}`}>
              {formatRupiah(totalUnrestricted)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Dana Terikat</CardDescription>
            <CardTitle className={`text-xl ${totalRestricted < 0 ? "text-destructive" : ""}`}>
              {formatRupiah(totalRestricted)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Grand Total Saldo</CardDescription>
            <CardTitle className={`text-xl ${grandTotal < 0 ? "text-destructive" : ""}`}>
              {formatRupiah(grandTotal)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>Pos Dana (ISAK 35)</CardTitle>
            <CardDescription>
              Pemisahan saldo dana operasional (Tidak Terikat) dan dana amanah khusus (Terikat).
            </CardDescription>
          </div>
          {canManage && (
            <Button size="sm" onClick={openCreateFund}>
              <Plus data-icon="inline-start" />
              <span>Tambah Pos Dana</span>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {funds.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada pos dana yang terdaftar.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama Pos Dana</TableHead>
                  <TableHead>Klasifikasi</TableHead>
                  <TableHead>Keterangan</TableHead>
                  <TableHead className="text-right">Saldo</TableHead>
                  <TableHead>Status</TableHead>
                  {canManage && <TableHead className="text-right">Aksi</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {funds.map((fund) => (
                  <TableRow key={fund.id} className={fund.isActive ? "" : "opacity-65"}>
                    <TableCell className="font-medium">{fund.name}</TableCell>
                    <TableCell>
                      <Badge
                        variant={fund.restrictionType === "RESTRICTED" ? "secondary" : "outline"}
                      >
                        {FUND_RESTRICTION_LABELS[fund.restrictionType]}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-xs whitespace-normal text-xs text-muted-foreground">
                      {fund.description || "-"}
                    </TableCell>
                    <TableCell
                      className={`text-right font-medium tabular-nums ${
                        fund.balance < 0 ? "text-destructive" : ""
                      }`}
                    >
                      {formatRupiah(fund.balance)}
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
                          size="icon-sm"
                          onClick={() => openEditFund(fund)}
                          aria-label={`Edit pos dana ${fund.name}`}
                          title="Edit pos dana"
                        >
                          <Pencil />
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

      <div className="grid gap-4 lg:grid-cols-2">
        <CategoryColumn
          title="Kategori Pemasukan"
          description="Sumber penerimaan kas dan infaq/donasi."
          categories={incomeCategories}
          canManage={canManage}
          onCreate={() => openCreateCategory("INCOME")}
          onEdit={openEditCategory}
        />
        <CategoryColumn
          title="Kategori Pengeluaran"
          description="Pos belanja operasional, dakwah, dan penyaluran."
          categories={expenseCategories}
          canManage={canManage}
          onCreate={() => openCreateCategory("EXPENSE")}
          onEdit={openEditCategory}
        />
      </div>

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
  description,
  categories,
  canManage,
  onCreate,
  onEdit,
}: {
  title: string;
  description: string;
  categories: TransactionCategoryItem[];
  canManage: boolean;
  onCreate: () => void;
  onEdit: (cat: TransactionCategoryItem) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {canManage && (
          <Button size="sm" variant="outline" onClick={onCreate}>
            <Plus data-icon="inline-start" />
            <span>Tambah</span>
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {categories.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada kategori.</p>
        ) : (
          <div className="flex flex-col divide-y">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className={`flex items-center justify-between gap-2 py-2.5 ${
                  cat.isActive ? "" : "opacity-60"
                }`}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-medium">{cat.name}</span>
                  {cat.isDefault && <Badge variant="outline">Bawaan</Badge>}
                  {!cat.isActive && <Badge variant="secondary">Nonaktif</Badge>}
                </div>
                {canManage && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => onEdit(cat)}
                    aria-label={`Edit kategori ${cat.name}`}
                    title="Edit kategori"
                  >
                    <Pencil />
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
