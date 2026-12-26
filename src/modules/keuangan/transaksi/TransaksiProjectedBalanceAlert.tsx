import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { FinancialTxType } from "@/db/schema/keuangan";
import { formatRupiah } from "@/lib/format";
import type { FinancialAccountItem, FinancialTransactionItem, FundItem } from "@/types/keuangan";

function getProjectedBalanceAfterTx(
  entityId: string,
  currentBalance: number,
  nextAmount: number,
  editing: FinancialTransactionItem | null,
  isAccount: boolean
): number {
  let baseBalance = currentBalance;
  if (editing && editing.status === "POSTED") {
    const srcId = isAccount ? editing.accountId : editing.fundId;
    const dstId = isAccount ? editing.destinationAccountId : editing.destinationFundId;
    if (editing.type === "INCOME" && srcId === entityId) {
      baseBalance -= editing.amount;
    } else if (editing.type === "EXPENSE" && srcId === entityId) {
      baseBalance += editing.amount;
    } else if (editing.type === "TRANSFER") {
      if (srcId === entityId) baseBalance += editing.amount;
      if (dstId === entityId) baseBalance -= editing.amount;
    }
  }
  return baseBalance - (Number.isFinite(nextAmount) ? nextAmount : 0);
}

/** Warning banner rendered when an expense or transfer projects a negative account or fund balance. */
export function TransaksiProjectedBalanceAlert({
  type,
  accountId,
  destinationAccountId,
  fundId,
  destinationFundId,
  amount,
  accounts,
  funds,
  editing,
}: {
  type: FinancialTxType;
  accountId: string;
  destinationAccountId: string;
  fundId: string;
  destinationFundId: string;
  amount: number;
  accounts: FinancialAccountItem[];
  funds: FundItem[];
  editing: FinancialTransactionItem | null;
}) {
  if ((type !== "EXPENSE" && type !== "TRANSFER") || amount <= 0) {
    return null;
  }

  const warnings: string[] = [];
  if (type === "EXPENSE" || accountId !== destinationAccountId) {
    const srcAcc = accounts.find((a) => a.id === accountId);
    if (srcAcc) {
      const projected = getProjectedBalanceAfterTx(
        srcAcc.id,
        srcAcc.balance,
        amount,
        editing,
        true
      );
      if (projected < 0) {
        warnings.push(`saldo akun "${srcAcc.name}" menjadi ${formatRupiah(projected)}`);
      }
    }
  }
  if (type === "EXPENSE" || fundId !== destinationFundId) {
    const srcFund = funds.find((f) => f.id === fundId);
    if (srcFund) {
      const projected = getProjectedBalanceAfterTx(
        srcFund.id,
        srcFund.balance,
        amount,
        editing,
        false
      );
      if (projected < 0) {
        warnings.push(`saldo pos dana "${srcFund.name}" menjadi ${formatRupiah(projected)}`);
      }
    }
  }

  if (warnings.length === 0) return null;

  return (
    <Alert>
      <AlertTriangle />
      <AlertTitle>Peringatan Saldo Negatif</AlertTitle>
      <AlertDescription>
        Perhatian: Transaksi ini membuat {warnings.join(" dan ")}. Penyimpanan tetap diizinkan untuk
        pencatatan mundur / talangan.
      </AlertDescription>
    </Alert>
  );
}
