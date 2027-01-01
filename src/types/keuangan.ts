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

export interface TransactionsPaginationMeta {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  startItem: number;
  endItem: number;
}

export interface TransactionsFilterSummary {
  totalIncome: number;
  totalExpense: number;
  verifiedCount: number;
  unverifiedCount: number;
  clarificationCount: number;
}

export type TransactionEditBlockReason = "NOT_FOUND" | "VOIDED" | "VERIFIED" | "PERIOD_LOCKED";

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

export interface ReportVerificationSummary {
  totalPosted: number;
  verified: number;
  unverified: number;
  needsClarification: number;
}

export interface FridayReportLine {
  id: string;
  txNumber: string;
  txDate: string;
  type: "INCOME" | "EXPENSE";
  fundName: string;
  fundRestrictionType: FundRestrictionType;
  categoryName: string | null;
  description: string;
  counterpartyName: string | null;
  amount: number;
  verificationStatus: VerificationStatus;
}

export interface FundPeriodRow {
  fundId: string;
  fundName: string;
  restrictionType: FundRestrictionType;
  openingBalance: number;
  inflows: number;
  outflows: number;
  transferIn: number;
  transferOut: number;
  transferNet: number;
  closingBalance: number;
}

export interface AccountPeriodRow {
  accountId: string;
  accountName: string;
  accountType: FinancialAccountType;
  openingBalance: number;
  inflows: number;
  outflows: number;
  transferIn: number;
  transferOut: number;
  transferNet: number;
  closingBalance: number;
}

export interface CategoryPeriodRow {
  categoryId: string | null;
  categoryName: string;
  type: "INCOME" | "EXPENSE";
  total: number;
  count: number;
}

export interface FridayReportData {
  reportType: "friday";
  fromDate: string;
  toDate: string;
  fridayDate: string;
  openingBalance: number;
  totalIncome: number;
  totalExpense: number;
  totalTransferCount: number;
  closingBalance: number;
  unrestrictedClosing: number;
  restrictedClosing: number;
  funds: FundPeriodRow[];
  transactions: FridayReportLine[];
  verification: ReportVerificationSummary;
}

export interface PeriodicReportData {
  reportType: "monthly" | "annual";
  fromDate: string;
  toDate: string;
  label: string;
  year: number;
  month: number | null;
  openingBalance: number;
  totalIncome: number;
  totalExpense: number;
  netChange: number;
  closingBalance: number;
  accounts: AccountPeriodRow[];
  funds: FundPeriodRow[];
  categories: CategoryPeriodRow[];
  verification: ReportVerificationSummary;
}

export interface Isak35ReportGroup {
  rows: FundPeriodRow[];
  openingBalance: number;
  inflows: number;
  outflows: number;
  transferNet: number;
  closingBalance: number;
}

export interface Isak35ReportData {
  reportType: "isak35";
  fromDate: string;
  toDate: string;
  unrestricted: Isak35ReportGroup;
  restricted: Isak35ReportGroup;
  grandTotalOpening: number;
  grandTotalClosing: number;
  verification: ReportVerificationSummary;
}

export interface ProkerRealizationRow {
  workProgramId: string;
  title: string;
  departmentId: string;
  departmentName: string;
  periodId: string;
  periodName: string;
  status: WorkProgramStatus;
  budgetAmount: number;
  realizedExpense: number;
  linkedIncome: number;
  remainingBudget: number;
  absorptionPct: number | null;
  isOverBudget: boolean;
}

export interface ProkerRealizationReportData {
  reportType: "proker";
  boardPeriodId: string | null;
  periodLabel: string;
  totalBudget: number;
  totalRealizedExpense: number;
  totalLinkedIncome: number;
  rows: ProkerRealizationRow[];
}

export type FinanceReportType = "friday" | "monthly" | "annual" | "isak35" | "proker";

export type FinanceReportData =
  | FridayReportData
  | PeriodicReportData
  | Isak35ReportData
  | ProkerRealizationReportData;
