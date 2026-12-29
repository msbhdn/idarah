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
import { formatNumber } from "@/lib/format";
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
          <TableHead className="min-w-48">Nama Akun</TableHead>
          <TableHead className="min-w-32">Jenis</TableHead>
          <TableHead className="min-w-48">Nomor / Atas Nama</TableHead>
          <TableHead className="min-w-36 text-right">Saldo Saat Ini (Rp)</TableHead>
          <TableHead className="w-24">Status</TableHead>
          {canManage && <TableHead className="w-20 text-right">Aksi</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {accounts.map((account) => (
          <TableRow key={account.id} className={account.isActive ? "" : "opacity-65"}>
            <TableCell className="max-w-60 whitespace-normal font-medium">{account.name}</TableCell>
            <TableCell>
              <Badge variant="outline">{ACCOUNT_TYPE_LABELS[account.accountType]}</Badge>
            </TableCell>
            <TableCell className="max-w-60 whitespace-normal text-muted-foreground">
              {account.accountNumber || account.accountHolder ? (
                <div className="flex flex-col">
                  {account.accountNumber && (
                    <span className="font-mono text-foreground">{account.accountNumber}</span>
                  )}
                  {account.accountHolder ? <span>a.n. {account.accountHolder}</span> : "-"}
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
              {formatNumber(account.balance)}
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
                  size="xs"
                  aria-label={`Edit akun ${account.name}`}
                  onClick={() => onEdit(account)}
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
  );
}
