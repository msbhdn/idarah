import { and, asc, eq, inArray, lte, ne, type SQL } from "drizzle-orm";
import type { DbOrTx } from "@/db/index";
import {
  boardPeriods,
  departments,
  workPrograms,
  type WorkProgramStatus,
} from "@/db/schema/kelembagaan";
import {
  financialAccounts,
  financialTransactions,
  funds,
  transactionCategories,
  type FinancialAccountType,
  type FinancialTxStatus,
  type FinancialTxType,
  type FundRestrictionType,
  type VerificationStatus,
} from "@/db/schema/keuangan";
import type {
  AccountPeriodRow,
  CategoryPeriodRow,
  FridayReportData,
  FridayReportLine,
  FundPeriodRow,
  Isak35ReportData,
  Isak35ReportGroup,
  PeriodicReportData,
  ProkerRealizationReportData,
  ProkerRealizationRow,
  ReportVerificationSummary,
} from "@/types/keuangan";
import { MONTH_LABELS } from "./rules";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const jakartaDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Minimal transaction shape required for pure report calculations. */
export interface ReportTxInput {
  type: FinancialTxType;
  status: FinancialTxStatus;
  txDate: string;
  accountId: string;
  destinationAccountId: string | null;
  fundId: string;
  destinationFundId: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
  workProgramId?: string | null;
  amount: number;
  verificationStatus?: VerificationStatus;
}

/** Minimal fund shape required for pure fund period aggregation. */
export interface ReportFundInput {
  id: string;
  name: string;
  restrictionType: FundRestrictionType;
}

/** Minimal account shape required for pure account period aggregation. */
export interface ReportAccountInput {
  id: string;
  name: string;
  accountType: FinancialAccountType;
}

/** Minimal work program shape required for pure realization aggregation. */
export interface ReportProgramInput {
  id: string;
  title: string;
  departmentId: string;
  departmentName: string;
  periodId: string;
  periodName: string;
  status: WorkProgramStatus;
  budgetAmount: number;
}

interface PeriodAccumulator {
  openingBalance: number;
  inflows: number;
  outflows: number;
  transferIn: number;
  transferOut: number;
}

function parseIsoUtcParts(isoDate: string): { year: number; month: number; day: number } {
  if (!ISO_DATE_RE.test(isoDate)) {
    throw new Error("Format tanggal harus YYYY-MM-DD.");
  }
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  const day = Number(isoDate.slice(8, 10));
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    throw new Error("Tanggal tidak valid.");
  }
  return { year, month, day };
}

function getJakartaDateIso(date: Date): string {
  const parts = jakartaDateFormatter.formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

/** Adds `deltaDays` to a `YYYY-MM-DD` string using UTC math to avoid timezone drift. */
export function addDaysIso(isoDate: string, deltaDays: number): string {
  const { year, month, day } = parseIsoUtcParts(isoDate);
  const next = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return next.toISOString().slice(0, 10);
}

/**
 * Returns the 7-day range `[previous Friday, Thursday]` for a selected Friday date.
 */
export function getRangeForFriday(fridayDate: string): {
  fridayDate: string;
  fromDate: string;
  toDate: string;
} {
  parseIsoUtcParts(fridayDate);
  return {
    fridayDate,
    fromDate: addDaysIso(fridayDate, -7),
    toDate: addDaysIso(fridayDate, -1),
  };
}

/**
 * Returns the default Friday report range relative to `Asia/Jakarta` today.
 * If today is Friday, today is the latest Friday; otherwise the most recent past Friday.
 */
export function getDefaultFridayRange(referenceDate: Date = new Date()): {
  fridayDate: string;
  fromDate: string;
  toDate: string;
} {
  const jakartaDate = getJakartaDateIso(referenceDate);
  const dow = new Date(`${jakartaDate}T00:00:00Z`).getUTCDay();
  const daysSinceFriday = (dow - 5 + 7) % 7;
  const fridayDate = addDaysIso(jakartaDate, -daysSinceFriday);
  return getRangeForFriday(fridayDate);
}

/** Returns the inclusive `[fromDate, toDate]` bounds for a calendar month. */
export function getMonthRange(year: number, month: number): { fromDate: string; toDate: string } {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error("Bulan harus antara 1 sampai 12.");
  }
  const mm = String(month).padStart(2, "0");
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    fromDate: `${year}-${mm}-01`,
    toDate: `${year}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
}

/** Returns the inclusive `[fromDate, toDate]` bounds for a calendar year. */
export function getYearRange(year: number): { fromDate: string; toDate: string } {
  return {
    fromDate: `${year}-01-01`,
    toDate: `${year}-12-31`,
  };
}

function accumulateEntityPeriods(
  ids: ReadonlyArray<string>,
  transactions: ReadonlyArray<ReportTxInput>,
  fromDate: string,
  toDate: string,
  getSourceId: (tx: ReportTxInput) => string,
  getDestinationId: (tx: ReportTxInput) => string | null
): Map<string, PeriodAccumulator> {
  const map = new Map<string, PeriodAccumulator>();
  for (const id of ids) {
    map.set(id, { openingBalance: 0, inflows: 0, outflows: 0, transferIn: 0, transferOut: 0 });
  }

  for (const tx of transactions) {
    if (tx.status !== "POSTED" || tx.txDate > toDate) {
      continue;
    }
    const sourceId = getSourceId(tx);
    const sourceAcc = map.get(sourceId);

    if (tx.txDate < fromDate) {
      if (tx.type === "INCOME") {
        if (sourceAcc) sourceAcc.openingBalance += tx.amount;
      } else if (tx.type === "EXPENSE") {
        if (sourceAcc) sourceAcc.openingBalance -= tx.amount;
      } else {
        const destAcc = map.get(getDestinationId(tx) ?? sourceId);
        if (sourceAcc) sourceAcc.openingBalance -= tx.amount;
        if (destAcc) destAcc.openingBalance += tx.amount;
      }
      continue;
    }

    if (tx.type === "INCOME") {
      if (sourceAcc) sourceAcc.inflows += tx.amount;
    } else if (tx.type === "EXPENSE") {
      if (sourceAcc) sourceAcc.outflows += tx.amount;
    } else {
      const destAcc = map.get(getDestinationId(tx) ?? sourceId);
      if (sourceAcc) sourceAcc.transferOut += tx.amount;
      if (destAcc) destAcc.transferIn += tx.amount;
    }
  }

  return map;
}

/** Computes opening, period movements, and closing balances for every fund. */
export function computeFundPeriodRows(
  fundList: ReadonlyArray<ReportFundInput>,
  transactions: ReadonlyArray<ReportTxInput>,
  fromDate: string,
  toDate: string
): FundPeriodRow[] {
  const accMap = accumulateEntityPeriods(
    fundList.map((f) => f.id),
    transactions,
    fromDate,
    toDate,
    (tx) => tx.fundId,
    (tx) => tx.destinationFundId
  );

  return fundList.map((fund) => {
    const acc = accMap.get(fund.id)!;
    const transferNet = acc.transferIn - acc.transferOut;
    const closingBalance = acc.openingBalance + acc.inflows - acc.outflows + transferNet;
    return {
      fundId: fund.id,
      fundName: fund.name,
      restrictionType: fund.restrictionType,
      openingBalance: acc.openingBalance,
      inflows: acc.inflows,
      outflows: acc.outflows,
      transferIn: acc.transferIn,
      transferOut: acc.transferOut,
      transferNet,
      closingBalance,
    };
  });
}

/** Computes opening, period movements, and closing balances for every financial account. */
export function computeAccountPeriodRows(
  accountList: ReadonlyArray<ReportAccountInput>,
  transactions: ReadonlyArray<ReportTxInput>,
  fromDate: string,
  toDate: string
): AccountPeriodRow[] {
  const accMap = accumulateEntityPeriods(
    accountList.map((a) => a.id),
    transactions,
    fromDate,
    toDate,
    (tx) => tx.accountId,
    (tx) => tx.destinationAccountId
  );

  return accountList.map((account) => {
    const acc = accMap.get(account.id)!;
    const transferNet = acc.transferIn - acc.transferOut;
    const closingBalance = acc.openingBalance + acc.inflows - acc.outflows + transferNet;
    return {
      accountId: account.id,
      accountName: account.name,
      accountType: account.accountType,
      openingBalance: acc.openingBalance,
      inflows: acc.inflows,
      outflows: acc.outflows,
      transferIn: acc.transferIn,
      transferOut: acc.transferOut,
      transferNet,
      closingBalance,
    };
  });
}

/** Groups posted INCOME and EXPENSE transactions in `[fromDate, toDate]` by category. */
export function computeCategoryPeriodRows(
  transactions: ReadonlyArray<ReportTxInput>,
  fromDate: string,
  toDate: string
): CategoryPeriodRow[] {
  const grouped = new Map<string, CategoryPeriodRow>();

  for (const tx of transactions) {
    if (tx.status !== "POSTED" || tx.txDate < fromDate || tx.txDate > toDate) {
      continue;
    }
    if (tx.type !== "INCOME" && tx.type !== "EXPENSE") {
      continue;
    }
    const categoryId = tx.categoryId ?? null;
    const categoryName = tx.categoryName ?? "Tanpa Kategori";
    const key = `${tx.type}:${categoryId ?? "none"}:${categoryName}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.total += tx.amount;
      existing.count += 1;
    } else {
      grouped.set(key, {
        categoryId,
        categoryName,
        type: tx.type,
        total: tx.amount,
        count: 1,
      });
    }
  }

  return [...grouped.values()].sort((a, b) => {
    if (a.type !== b.type) return a.type === "INCOME" ? -1 : 1;
    if (b.total !== a.total) return b.total - a.total;
    return a.categoryName.localeCompare(b.categoryName, "id");
  });
}

/** Counts verification statuses of posted transactions within `[fromDate, toDate]`. */
export function computeVerificationSummary(
  transactions: ReadonlyArray<ReportTxInput>,
  fromDate: string,
  toDate: string
): ReportVerificationSummary {
  const summary: ReportVerificationSummary = {
    totalPosted: 0,
    verified: 0,
    unverified: 0,
    needsClarification: 0,
  };

  for (const tx of transactions) {
    if (tx.status !== "POSTED" || tx.txDate < fromDate || tx.txDate > toDate) {
      continue;
    }
    summary.totalPosted += 1;
    if (tx.verificationStatus === "VERIFIED") {
      summary.verified += 1;
    } else if (tx.verificationStatus === "NEEDS_CLARIFICATION") {
      summary.needsClarification += 1;
    } else {
      summary.unverified += 1;
    }
  }

  return summary;
}

function summarizeIsak35Group(rows: FundPeriodRow[]): Isak35ReportGroup {
  return rows.reduce<Isak35ReportGroup>(
    (acc, row) => ({
      rows: acc.rows,
      openingBalance: acc.openingBalance + row.openingBalance,
      inflows: acc.inflows + row.inflows,
      outflows: acc.outflows + row.outflows,
      transferNet: acc.transferNet + row.transferNet,
      closingBalance: acc.closingBalance + row.closingBalance,
    }),
    { rows, openingBalance: 0, inflows: 0, outflows: 0, transferNet: 0, closingBalance: 0 }
  );
}

/** Strictly separates `UNRESTRICTED` and `RESTRICTED` funds with subtotals and grand totals. */
export function computeIsak35Summary(fundRows: ReadonlyArray<FundPeriodRow>): {
  unrestricted: Isak35ReportGroup;
  restricted: Isak35ReportGroup;
  grandTotalOpening: number;
  grandTotalClosing: number;
} {
  const unrestricted = summarizeIsak35Group(
    fundRows.filter((row) => row.restrictionType === "UNRESTRICTED")
  );
  const restricted = summarizeIsak35Group(
    fundRows.filter((row) => row.restrictionType === "RESTRICTED")
  );

  return {
    unrestricted,
    restricted,
    grandTotalOpening: unrestricted.openingBalance + restricted.openingBalance,
    grandTotalClosing: unrestricted.closingBalance + restricted.closingBalance,
  };
}

/** Computes budget realization per non-cancelled work program from posted transactions. */
export function computeProkerRealizationRows(
  programs: ReadonlyArray<ReportProgramInput>,
  transactions: ReadonlyArray<Pick<ReportTxInput, "type" | "status" | "workProgramId" | "amount">>
): ProkerRealizationRow[] {
  const activePrograms = programs.filter((program) => program.status !== "CANCELLED");
  const totals = new Map<string, { expense: number; income: number }>();
  for (const program of activePrograms) {
    totals.set(program.id, { expense: 0, income: 0 });
  }

  for (const tx of transactions) {
    if (tx.status !== "POSTED" || !tx.workProgramId) {
      continue;
    }
    const bucket = totals.get(tx.workProgramId);
    if (!bucket) {
      continue;
    }
    if (tx.type === "EXPENSE") {
      bucket.expense += tx.amount;
    } else if (tx.type === "INCOME") {
      bucket.income += tx.amount;
    }
  }

  return activePrograms.map((program) => {
    const bucket = totals.get(program.id)!;
    const realizedExpense = bucket.expense;
    const linkedIncome = bucket.income;
    const remainingBudget = program.budgetAmount - realizedExpense;
    const absorptionPct =
      program.budgetAmount > 0 ? Math.round((realizedExpense / program.budgetAmount) * 100) : null;
    const isOverBudget = program.budgetAmount > 0 && realizedExpense > program.budgetAmount;

    return {
      workProgramId: program.id,
      title: program.title,
      departmentId: program.departmentId,
      departmentName: program.departmentName,
      periodId: program.periodId,
      periodName: program.periodName,
      status: program.status,
      budgetAmount: program.budgetAmount,
      realizedExpense,
      linkedIncome,
      remainingBudget,
      absorptionPct,
      isOverBudget,
    };
  });
}

async function fetchPostedTransactionsThrough(db: DbOrTx, mosqueId: string, toDate: string) {
  return db
    .select({
      id: financialTransactions.id,
      txNumber: financialTransactions.txNumber,
      type: financialTransactions.type,
      status: financialTransactions.status,
      txDate: financialTransactions.txDate,
      accountId: financialTransactions.accountId,
      destinationAccountId: financialTransactions.destinationAccountId,
      fundId: financialTransactions.fundId,
      destinationFundId: financialTransactions.destinationFundId,
      fundName: funds.name,
      fundRestrictionType: funds.restrictionType,
      categoryId: financialTransactions.categoryId,
      categoryName: transactionCategories.name,
      description: financialTransactions.description,
      counterpartyName: financialTransactions.counterpartyName,
      amount: financialTransactions.amount,
      verificationStatus: financialTransactions.verificationStatus,
    })
    .from(financialTransactions)
    .innerJoin(funds, eq(funds.id, financialTransactions.fundId))
    .leftJoin(transactionCategories, eq(transactionCategories.id, financialTransactions.categoryId))
    .where(
      and(
        eq(financialTransactions.mosqueId, mosqueId),
        eq(financialTransactions.status, "POSTED"),
        lte(financialTransactions.txDate, toDate)
      )
    )
    .orderBy(asc(financialTransactions.txDate), asc(financialTransactions.txNumber));
}

/** Builds the weekly Friday bulletin financial report scoped to `mosqueId`. */
export async function buildFridayReport(
  db: DbOrTx,
  mosqueId: string,
  fromDate: string,
  toDate: string,
  fridayDate?: string
): Promise<FridayReportData> {
  const [fundList, txRows] = await Promise.all([
    db
      .select({
        id: funds.id,
        name: funds.name,
        restrictionType: funds.restrictionType,
      })
      .from(funds)
      .where(eq(funds.mosqueId, mosqueId))
      .orderBy(asc(funds.restrictionType), asc(funds.name)),
    fetchPostedTransactionsThrough(db, mosqueId, toDate),
  ]);

  const fundRows = computeFundPeriodRows(fundList, txRows, fromDate, toDate);
  const openingBalance = fundRows.reduce((sum, r) => sum + r.openingBalance, 0);
  const totalIncome = fundRows.reduce((sum, r) => sum + r.inflows, 0);
  const totalExpense = fundRows.reduce((sum, r) => sum + r.outflows, 0);
  const closingBalance = fundRows.reduce((sum, r) => sum + r.closingBalance, 0);
  const unrestrictedClosing = fundRows
    .filter((r) => r.restrictionType === "UNRESTRICTED")
    .reduce((sum, r) => sum + r.closingBalance, 0);
  const restrictedClosing = fundRows
    .filter((r) => r.restrictionType === "RESTRICTED")
    .reduce((sum, r) => sum + r.closingBalance, 0);

  let totalTransferCount = 0;
  const transactions: FridayReportLine[] = [];
  for (const tx of txRows) {
    if (tx.txDate < fromDate || tx.txDate > toDate) {
      continue;
    }
    if (tx.type === "TRANSFER") {
      totalTransferCount += 1;
      continue;
    }
    transactions.push({
      id: tx.id,
      txNumber: tx.txNumber,
      txDate: tx.txDate,
      type: tx.type,
      fundName: tx.fundName,
      fundRestrictionType: tx.fundRestrictionType,
      categoryName: tx.categoryName,
      description: tx.description,
      counterpartyName: tx.counterpartyName,
      amount: tx.amount,
      verificationStatus: tx.verificationStatus,
    });
  }

  return {
    reportType: "friday",
    fromDate,
    toDate,
    fridayDate: fridayDate ?? addDaysIso(toDate, 1),
    openingBalance,
    totalIncome,
    totalExpense,
    totalTransferCount,
    closingBalance,
    unrestrictedClosing,
    restrictedClosing,
    funds: fundRows,
    transactions,
    verification: computeVerificationSummary(txRows, fromDate, toDate),
  };
}

/** Builds a monthly or annual financial summary report scoped to `mosqueId`. */
export async function buildPeriodicReport(
  db: DbOrTx,
  mosqueId: string,
  reportType: "monthly" | "annual",
  year: number,
  month?: number | null
): Promise<PeriodicReportData> {
  let fromDate: string;
  let toDate: string;
  let label: string;
  let resolvedMonth: number | null;

  if (reportType === "monthly") {
    if (!month || !Number.isInteger(month) || month < 1 || month > 12) {
      throw new Error("Laporan bulanan memerlukan parameter bulan (1-12).");
    }
    ({ fromDate, toDate } = getMonthRange(year, month));
    label = `${MONTH_LABELS[month]} ${year}`;
    resolvedMonth = month;
  } else {
    ({ fromDate, toDate } = getYearRange(year));
    label = `Tahun ${year}`;
    resolvedMonth = null;
  }

  const [accountList, fundList, txRows] = await Promise.all([
    db
      .select({
        id: financialAccounts.id,
        name: financialAccounts.name,
        accountType: financialAccounts.accountType,
      })
      .from(financialAccounts)
      .where(eq(financialAccounts.mosqueId, mosqueId))
      .orderBy(asc(financialAccounts.accountType), asc(financialAccounts.name)),
    db
      .select({
        id: funds.id,
        name: funds.name,
        restrictionType: funds.restrictionType,
      })
      .from(funds)
      .where(eq(funds.mosqueId, mosqueId))
      .orderBy(asc(funds.restrictionType), asc(funds.name)),
    fetchPostedTransactionsThrough(db, mosqueId, toDate),
  ]);

  const accounts = computeAccountPeriodRows(accountList, txRows, fromDate, toDate);
  const fundRows = computeFundPeriodRows(fundList, txRows, fromDate, toDate);
  const categories = computeCategoryPeriodRows(txRows, fromDate, toDate);
  const verification = computeVerificationSummary(txRows, fromDate, toDate);

  const openingBalance = fundRows.reduce((sum, r) => sum + r.openingBalance, 0);
  const totalIncome = fundRows.reduce((sum, r) => sum + r.inflows, 0);
  const totalExpense = fundRows.reduce((sum, r) => sum + r.outflows, 0);
  const netChange = totalIncome - totalExpense;
  const closingBalance = fundRows.reduce((sum, r) => sum + r.closingBalance, 0);

  return {
    reportType,
    fromDate,
    toDate,
    label,
    year,
    month: resolvedMonth,
    openingBalance,
    totalIncome,
    totalExpense,
    netChange,
    closingBalance,
    accounts,
    funds: fundRows,
    categories,
    verification,
  };
}

/** Builds the ISAK 35 unrestricted vs restricted fund summary report scoped to `mosqueId`. */
export async function buildFundSummaryReport(
  db: DbOrTx,
  mosqueId: string,
  fromDate: string,
  toDate: string
): Promise<Isak35ReportData> {
  const [fundList, txRows] = await Promise.all([
    db
      .select({
        id: funds.id,
        name: funds.name,
        restrictionType: funds.restrictionType,
      })
      .from(funds)
      .where(eq(funds.mosqueId, mosqueId))
      .orderBy(asc(funds.restrictionType), asc(funds.name)),
    fetchPostedTransactionsThrough(db, mosqueId, toDate),
  ]);

  const fundRows = computeFundPeriodRows(fundList, txRows, fromDate, toDate);
  const summary = computeIsak35Summary(fundRows);
  const verification = computeVerificationSummary(txRows, fromDate, toDate);

  return {
    reportType: "isak35",
    fromDate,
    toDate,
    ...summary,
    verification,
  };
}

/** Builds the work program budget vs realization report scoped to `mosqueId`. */
export async function buildProkerRealizationReport(
  db: DbOrTx,
  mosqueId: string,
  options?: { boardPeriodId?: string | null; departmentId?: string | null }
): Promise<ProkerRealizationReportData> {
  const boardPeriodId = options?.boardPeriodId ?? null;
  const departmentId = options?.departmentId ?? null;

  const conditions: SQL[] = [
    eq(workPrograms.mosqueId, mosqueId),
    ne(workPrograms.status, "CANCELLED"),
  ];
  if (boardPeriodId) {
    conditions.push(eq(workPrograms.boardPeriodId, boardPeriodId));
  }
  if (departmentId) {
    conditions.push(eq(workPrograms.departmentId, departmentId));
  }

  const programs = await db
    .select({
      id: workPrograms.id,
      title: workPrograms.title,
      departmentId: workPrograms.departmentId,
      departmentName: departments.name,
      periodId: workPrograms.boardPeriodId,
      periodName: boardPeriods.name,
      status: workPrograms.status,
      budgetAmount: workPrograms.budgetAmount,
    })
    .from(workPrograms)
    .innerJoin(departments, eq(departments.id, workPrograms.departmentId))
    .innerJoin(boardPeriods, eq(boardPeriods.id, workPrograms.boardPeriodId))
    .where(and(...conditions))
    .orderBy(
      asc(boardPeriods.startDate),
      asc(departments.sortOrder),
      asc(departments.name),
      asc(workPrograms.title)
    );

  let periodLabel = "Semua Periode Kepengurusan";
  if (boardPeriodId) {
    const matched = programs[0]?.periodName;
    if (matched) {
      periodLabel = matched;
    } else {
      const [periodRow] = await db
        .select({ name: boardPeriods.name })
        .from(boardPeriods)
        .where(and(eq(boardPeriods.id, boardPeriodId), eq(boardPeriods.mosqueId, mosqueId)))
        .limit(1);
      periodLabel = periodRow?.name ?? "Periode Tidak Ditemukan";
    }
  }

  const programIds = programs.map((program) => program.id);
  const txRows =
    programIds.length === 0
      ? []
      : await db
          .select({
            type: financialTransactions.type,
            status: financialTransactions.status,
            workProgramId: financialTransactions.workProgramId,
            amount: financialTransactions.amount,
          })
          .from(financialTransactions)
          .where(
            and(
              eq(financialTransactions.mosqueId, mosqueId),
              eq(financialTransactions.status, "POSTED"),
              inArray(financialTransactions.workProgramId, programIds)
            )
          );

  const rows = computeProkerRealizationRows(programs, txRows);
  const totalBudget = rows.reduce((sum, r) => sum + r.budgetAmount, 0);
  const totalRealizedExpense = rows.reduce((sum, r) => sum + r.realizedExpense, 0);
  const totalLinkedIncome = rows.reduce((sum, r) => sum + r.linkedIncome, 0);

  return {
    reportType: "proker",
    boardPeriodId,
    periodLabel,
    totalBudget,
    totalRealizedExpense,
    totalLinkedIncome,
    rows,
  };
}
