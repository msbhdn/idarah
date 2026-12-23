import type { WorkProgramStatus } from "@/db/schema/kelembagaan";
import type {
  FinancialAccountType,
  FinancialTxStatus,
  FinancialTxType,
  FundRestrictionType,
  PeriodLockSnapshot,
  PeriodLockStatus,
  TxCategoryType,
  VerificationStatus,
} from "@/db/schema/keuangan";

export interface FinancialAccountItem {
  id: string;
  name: string;
  accountType: FinancialAccountType;
  accountNumber: string | null;
  accountHolder: string | null;
  isActive: boolean;
  balance: number;
}

export interface FundItem {
  id: string;
  name: string;
  restrictionType: FundRestrictionType;
  description: string | null;
  isActive: boolean;
  balance: number;
}

export interface TransactionCategoryItem {
  id: string;
  type: TxCategoryType;
  name: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface FinancialTransactionItem {
  id: string;
  txNumber: string;
  type: FinancialTxType;
  txDate: string;
  accountId: string;
  accountName: string;
  accountType: FinancialAccountType;
  destinationAccountId: string | null;
  destinationAccountName: string | null;
  fundId: string;
  fundName: string;
  fundRestrictionType: FundRestrictionType;
  destinationFundId: string | null;
  destinationFundName: string | null;
  destinationFundRestrictionType: FundRestrictionType | null;
  categoryId: string | null;
  categoryName: string | null;
  amount: number;
  description: string;
  workProgramId: string | null;
  workProgramTitle: string | null;
  counterpartyName: string | null;
  attachmentFileId: string | null;
  attachmentFileName: string | null;
  attachmentMimeType: string | null;
  attachmentSizeBytes: number | null;
  status: FinancialTxStatus;
  voidReason: string | null;
  voidedByName: string | null;
  voidedAt: string | Date | null;
  verificationStatus: VerificationStatus;
  verifiedByName: string | null;
  verifiedAt: string | Date | null;
  verificationNote: string | null;
  createdByName: string | null;
  createdAt: string | Date;
  isPeriodLocked: boolean;
}

export interface LinkableWorkProgramOption {
  id: string;
  title: string;
  departmentId: string;
  departmentName: string;
  status: WorkProgramStatus;
  budgetAmount: number;
}

export interface PeriodLockItem {
  id: string;
  year: number;
  month: number;
  status: PeriodLockStatus;
  summarySnapshot: PeriodLockSnapshot;
  lockedByName: string | null;
  lockedAt: string | Date;
  unlockedByName: string | null;
  unlockedAt: string | Date | null;
  unlockReason: string | null;
}

export interface MonthVerificationSummary {
  year: number;
  month: number;
  totalPosted: number;
  verified: number;
  unverified: number;
  needsClarification: number;
  monthlyIncome: number;
  monthlyExpense: number;
  lockStatus: PeriodLockStatus | "OPEN";
}
