import { Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatRupiah } from "@/lib/format";
import type { FinancialAccountItem } from "@/types/keuangan";
import { ACCOUNT_TYPE_LABELS } from "../rules";

export function AkunTable({
  accounts,
  canManage,
  onEdit,
}: {
  accounts: FinancialAccountItem[];
  canManage: boolean;
  onEdit: (account: FinancialAccountItem) => void;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Nama Akun</TableHead>
          <TableHead>Jenis</TableHead>
          <TableHead>Nomor / Atas Nama</TableHead>
          <TableHead className="text-right">Saldo Saat Ini</TableHead>
          <TableHead>Status</TableHead>
          {canManage && <TableHead className="text-right">Aksi</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {accounts.map((account) => (
          <TableRow key={account.id} className={account.isActive ? "" : "opacity-65"}>
            <TableCell className="font-medium">{account.name}</TableCell>
            <TableCell>
              <Badge variant="outline">{ACCOUNT_TYPE_LABELS[account.accountType]}</Badge>
            </TableCell>
            <TableCell className="text-xs text-muted-foreground">
              {account.accountNumber || account.accountHolder ? (
                <div className="flex flex-col">
                  {account.accountNumber && (
                    <span className="font-mono text-foreground">{account.accountNumber}</span>
                  )}
                  {account.accountHolder && <span>a.n. {account.accountHolder}</span>}
                </div>
              ) : (
                "-"
              )}
            </TableCell>
            <TableCell
              className={`text-right font-medium tabular-nums ${
                account.balance < 0 ? "text-destructive" : ""
              }`}
            >
              {formatRupiah(account.balance)}
            </TableCell>
            <TableCell>
              <Badge variant={account.isActive ? "default" : "secondary"}>
                {account.isActive ? "Aktif" : "Nonaktif"}
              </Badge>
            </TableCell>
            {canManage && (
              <TableCell className="text-right">
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={() => onEdit(account)}
                  aria-label={`Edit akun ${account.name}`}
                  title="Edit akun"
                >
                  <Pencil />
                </Button>
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
