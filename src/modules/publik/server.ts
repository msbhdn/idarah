import { createServerFn } from "@tanstack/react-start";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/index";
import { normalizePublicSettings, type PublicSettings } from "@/db/schema/core";
import {
  boardPeriods,
  committeePositions,
  departments,
  workPrograms,
} from "@/db/schema/kelembagaan";
import {
  financialTransactions,
  funds,
  transactionCategories,
  type FinancialTxStatus,
  type FinancialTxType,
  type FundRestrictionType,
  type VerificationStatus,
} from "@/db/schema/keuangan";
import { isSelfHost } from "@/lib/env";
import { resolvePublicTenant } from "@/lib/tenant";
import { computeFundBalances, getCurrentJakartaYearMonth } from "@/modules/keuangan/rules";

export interface PublicTransactionItem {
  id: string;
  txDate: string;
  type: "INCOME" | "EXPENSE";
  fundName: string;
  fundRestrictionType: FundRestrictionType;
  categoryName: string | null;
  description: string;
  displayCounterparty: string | null;
  amount: number;
  verificationStatus: VerificationStatus;
}

export interface RawPublicTransactionRow {
  id: string;
  txDate: string;
  type: FinancialTxType;
  status: FinancialTxStatus;
  fundName: string;
  fundRestrictionType: FundRestrictionType;
  categoryName: string | null;
  description: string;
  counterpartyName: string | null;
  amount: number;
  verificationStatus: VerificationStatus;
}

export interface PublicFundBalanceItem {
  id: string;
  name: string;
  restrictionType: FundRestrictionType;
  description: string | null;
  balance: number;
}

export interface PublicFundBalancesData {
  unrestricted: PublicFundBalanceItem[];
  restricted: PublicFundBalanceItem[];
  unrestrictedTotal: number;
  restrictedTotal: number;
  totalBalance: number;
}

export interface VerificationBadgeData {
  scope: "YEAR" | "ALL";
  year: number;
  totalPosted: number;
  verifiedCount: number;
  percentage: number;
}

export interface PublicWorkProgramItem {
  id: string;
  title: string;
  description: string | null;
  departmentName: string | null;
  status: "APPROVED" | "IN_PROGRESS" | "COMPLETED";
  progressPct: number;
  targetOutput: string | null;
  startDate: string | null;
  endDate: string | null;
  budgetAmount: number | null;
  realizedAmount: number | null;
}

export interface RawPublicWorkProgramRow {
  id: string;
  title: string;
  description: string | null;
  departmentName: string | null;
  status: string;
  progressPct: number;
  targetOutput: string | null;
  startDate: string | null;
  endDate: string | null;
  budgetAmount: number;
  isPublic: boolean;
}

export interface PublicMosquePageData {
  mode: "self-host" | "saas";
  mosque: {
    id: string;
    slug: string;
    name: string;
    address: string | null;
    phone: string | null;
    email: string | null;
    logoUrl: string | null;
  };
  publicSettings: PublicSettings;
  activePeriod: {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
  } | null;
  committee: Array<{
    id: string;
    fullName: string;
    positionTitle: string;
    departmentName: string | null;
  }>;
  finance: {
    fundBalances: PublicFundBalancesData | null;
    verificationBadge: VerificationBadgeData | null;
    recentTransactions: PublicTransactionItem[] | null;
  };
  workPrograms: PublicWorkProgramItem[];
}

const PUBLIC_PROGRAM_STATUSES = ["APPROVED", "IN_PROGRESS", "COMPLETED"] as const;
const MAX_PUBLIC_TRANSACTIONS = 15;

function isPublicProgramStatus(status: string): status is "APPROVED" | "IN_PROGRESS" | "COMPLETED" {
  return status === "APPROVED" || status === "IN_PROGRESS" || status === "COMPLETED";
}

/** Filters posted INCOME/EXPENSE transactions, caps at 15, masks donors, and strips internal fields. */
export function sanitizePublicTransactions(
  rows: ReadonlyArray<RawPublicTransactionRow>,
  anonymizeDonors: boolean
): PublicTransactionItem[] {
  const result: PublicTransactionItem[] = [];
  for (const row of rows) {
    if (row.status !== "POSTED") continue;
    if (row.type !== "INCOME" && row.type !== "EXPENSE") continue;
    result.push({
      id: row.id,
      txDate: row.txDate,
      type: row.type,
      fundName: row.fundName,
      fundRestrictionType: row.fundRestrictionType,
      categoryName: row.categoryName,
      description: row.description,
      displayCounterparty:
        row.type === "INCOME"
          ? anonymizeDonors
            ? "Hamba Allah"
            : row.counterpartyName
          : row.counterpartyName,
      amount: row.amount,
      verificationStatus: row.verificationStatus,
    });
    if (result.length >= MAX_PUBLIC_TRANSACTIONS) break;
  }
  return result;
}

/** Filters public approved/running/completed programs and hides budgets when disabled. */
export function sanitizePublicWorkPrograms(
  programs: ReadonlyArray<RawPublicWorkProgramRow>,
  realizedMap: ReadonlyMap<string, number>,
  showProgramBudget: boolean
): PublicWorkProgramItem[] {
  const result: PublicWorkProgramItem[] = [];
  for (const p of programs) {
    if (!p.isPublic || !isPublicProgramStatus(p.status)) continue;
    result.push({
      id: p.id,
      title: p.title,
      description: p.description,
      departmentName: p.departmentName,
      status: p.status,
      progressPct: p.progressPct,
      targetOutput: p.targetOutput,
      startDate: p.startDate,
      endDate: p.endDate,
      budgetAmount: showProgramBudget ? p.budgetAmount : null,
      realizedAmount: showProgramBudget ? (realizedMap.get(p.id) ?? 0) : null,
    });
  }
  return result;
}

/** Computes supervisor verification percentage for the current year, falling back to all-time. */
export function computeVerificationBadge(
  txs: ReadonlyArray<{
    txDate: string;
    status: FinancialTxStatus;
    verificationStatus: VerificationStatus;
  }>,
  currentYear: number
): VerificationBadgeData {
  const posted = txs.filter((tx) => tx.status === "POSTED");
  const yearPrefix = String(currentYear);
  const yearPosted = posted.filter((tx) => tx.txDate.startsWith(yearPrefix));
  const target = yearPosted.length > 0 ? yearPosted : posted;
  const scope: "YEAR" | "ALL" = yearPosted.length > 0 ? "YEAR" : "ALL";
  const totalPosted = target.length;
  const verifiedCount = target.filter((tx) => tx.verificationStatus === "VERIFIED").length;
  const percentage = totalPosted > 0 ? Math.round((verifiedCount / totalPosted) * 100) : 0;

  return {
    scope,
    year: currentYear,
    totalPosted,
    verifiedCount,
    percentage,
  };
}

export const getPublicMosquePageDataFn = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().optional() }).optional())
  .handler(async ({ data }): Promise<PublicMosquePageData | null> => {
    const mosque = await resolvePublicTenant(data?.slug);
    if (!mosque) return null;

    const db = getDb();
    const publicSettings = normalizePublicSettings(mosque.publicSettings);
    const mode: "self-host" | "saas" = isSelfHost() ? "self-host" : "saas";

    const [activePeriod] = await db
      .select({
        id: boardPeriods.id,
        name: boardPeriods.name,
        startDate: boardPeriods.startDate,
        endDate: boardPeriods.endDate,
      })
      .from(boardPeriods)
      .where(and(eq(boardPeriods.mosqueId, mosque.id), eq(boardPeriods.status, "ACTIVE")))
      .limit(1);

    const committee = activePeriod
      ? await db
          .select({
            id: committeePositions.id,
            fullName: committeePositions.fullName,
            positionTitle: committeePositions.positionTitle,
            departmentName: departments.name,
          })
          .from(committeePositions)
          .leftJoin(departments, eq(committeePositions.departmentId, departments.id))
          .where(
            and(
              eq(committeePositions.mosqueId, mosque.id),
              eq(committeePositions.boardPeriodId, activePeriod.id),
              eq(committeePositions.isPublic, true)
            )
          )
          .orderBy(asc(committeePositions.sortOrder), asc(committeePositions.fullName))
      : [];

    let fundBalances: PublicFundBalancesData | null = null;
    let verificationBadge: VerificationBadgeData | null = null;
    let recentTransactions: PublicTransactionItem[] | null = null;

    if (publicSettings.show_fund_balances || publicSettings.show_verification_badge) {
      const postedTxs = await db
        .select({
          type: financialTransactions.type,
          status: financialTransactions.status,
          fundId: financialTransactions.fundId,
          destinationFundId: financialTransactions.destinationFundId,
          amount: financialTransactions.amount,
          txDate: financialTransactions.txDate,
          verificationStatus: financialTransactions.verificationStatus,
        })
        .from(financialTransactions)
        .where(
          and(
            eq(financialTransactions.mosqueId, mosque.id),
            eq(financialTransactions.status, "POSTED")
          )
        );

      if (publicSettings.show_fund_balances) {
        const activeFunds = await db
          .select({
            id: funds.id,
            name: funds.name,
            restrictionType: funds.restrictionType,
            description: funds.description,
          })
          .from(funds)
          .where(and(eq(funds.mosqueId, mosque.id), eq(funds.isActive, true)))
          .orderBy(asc(funds.name));

        const balanceMap = computeFundBalances(
          activeFunds,
          postedTxs.map((tx) => ({
            type: tx.type,
            status: tx.status,
            accountId: "",
            destinationAccountId: null,
            fundId: tx.fundId,
            destinationFundId: tx.destinationFundId,
            amount: tx.amount,
          }))
        );

        const unrestricted: PublicFundBalanceItem[] = [];
        const restricted: PublicFundBalanceItem[] = [];
        let unrestrictedTotal = 0;
        let restrictedTotal = 0;

        for (const fund of activeFunds) {
          const balance = balanceMap.get(fund.id) ?? 0;
          const item: PublicFundBalanceItem = {
            id: fund.id,
            name: fund.name,
            restrictionType: fund.restrictionType,
            description: fund.description,
            balance,
          };
          if (fund.restrictionType === "UNRESTRICTED") {
            unrestricted.push(item);
            unrestrictedTotal += balance;
          } else {
            restricted.push(item);
            restrictedTotal += balance;
          }
        }

        fundBalances = {
          unrestricted,
          restricted,
          unrestrictedTotal,
          restrictedTotal,
          totalBalance: unrestrictedTotal + restrictedTotal,
        };
      }

      if (publicSettings.show_verification_badge) {
        verificationBadge = computeVerificationBadge(postedTxs, getCurrentJakartaYearMonth().year);
      }
    }

    if (publicSettings.show_recent_transactions) {
      const rawRecent = await db
        .select({
          id: financialTransactions.id,
          txDate: financialTransactions.txDate,
          type: financialTransactions.type,
          status: financialTransactions.status,
          fundName: funds.name,
          fundRestrictionType: funds.restrictionType,
          categoryName: transactionCategories.name,
          description: financialTransactions.description,
          counterpartyName: financialTransactions.counterpartyName,
          amount: financialTransactions.amount,
          verificationStatus: financialTransactions.verificationStatus,
        })
        .from(financialTransactions)
        .innerJoin(funds, eq(financialTransactions.fundId, funds.id))
        .leftJoin(
          transactionCategories,
          eq(financialTransactions.categoryId, transactionCategories.id)
        )
        .where(
          and(
            eq(financialTransactions.mosqueId, mosque.id),
            eq(financialTransactions.status, "POSTED"),
            inArray(financialTransactions.type, ["INCOME", "EXPENSE"])
          )
        )
        .orderBy(desc(financialTransactions.txDate), desc(financialTransactions.createdAt))
        .limit(MAX_PUBLIC_TRANSACTIONS);

      recentTransactions = sanitizePublicTransactions(rawRecent, publicSettings.anonymize_donors);
    }

    const programRows = await db
      .select({
        id: workPrograms.id,
        title: workPrograms.title,
        description: workPrograms.description,
        departmentName: departments.name,
        status: workPrograms.status,
        progressPct: workPrograms.progressPct,
        targetOutput: workPrograms.targetOutput,
        startDate: workPrograms.startDate,
        endDate: workPrograms.endDate,
        budgetAmount: workPrograms.budgetAmount,
        isPublic: workPrograms.isPublic,
      })
      .from(workPrograms)
      .leftJoin(departments, eq(workPrograms.departmentId, departments.id))
      .where(
        and(
          eq(workPrograms.mosqueId, mosque.id),
          eq(workPrograms.isPublic, true),
          inArray(workPrograms.status, [...PUBLIC_PROGRAM_STATUSES])
        )
      )
      .orderBy(desc(workPrograms.startDate), desc(workPrograms.createdAt));

    const realizedMap = new Map<string, number>();
    if (publicSettings.show_program_budget && programRows.length > 0) {
      const programIds = programRows.map((p) => p.id);
      const realizedRows = await db
        .select({
          workProgramId: financialTransactions.workProgramId,
          total: sql<string>`COALESCE(SUM(${financialTransactions.amount}), 0)`,
        })
        .from(financialTransactions)
        .where(
          and(
            eq(financialTransactions.mosqueId, mosque.id),
            eq(financialTransactions.status, "POSTED"),
            eq(financialTransactions.type, "EXPENSE"),
            inArray(financialTransactions.workProgramId, programIds)
          )
        )
        .groupBy(financialTransactions.workProgramId);

      for (const row of realizedRows) {
        if (row.workProgramId) {
          realizedMap.set(row.workProgramId, Number(row.total));
        }
      }
    }

    return {
      mode,
      mosque: {
        id: mosque.id,
        slug: mosque.slug,
        name: mosque.name,
        address: mosque.address,
        phone: mosque.phone,
        email: mosque.email,
        logoUrl: mosque.logoFileId ? `/api/files/${mosque.logoFileId}` : null,
      },
      publicSettings,
      activePeriod: activePeriod ?? null,
      committee,
      finance: {
        fundBalances,
        verificationBadge,
        recentTransactions,
      },
      workPrograms: sanitizePublicWorkPrograms(
        programRows,
        realizedMap,
        publicSettings.show_program_budget
      ),
    };
  });
