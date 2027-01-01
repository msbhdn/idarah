import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { getDb, type DbOrTx } from "@/db/index";
import { files, users, type MosqueRole } from "@/db/schema/core";
import {
  boardPeriods,
  departments,
  legalDocuments,
  workPrograms,
  type WorkProgramStatus,
} from "@/db/schema/kelembagaan";
import {
  financialAccounts,
  financialPeriodLocks,
  financialTransactions,
  financialTxSequences,
  funds,
  transactionCategories,
  type PeriodLockSnapshot,
} from "@/db/schema/keuangan";
import { OPENING_BALANCE_CATEGORY_NAME } from "@/db/seed";
import { auditService } from "@/lib/audit";
import { hasPermission } from "@/lib/rbac";
import { getAdapterForDriver } from "@/lib/storage/index";
import { HttpError, requireMosqueAccess } from "@/lib/tenant";
import type {
  FinanceReportData,
  FinanceReportType,
  FinancialAccountItem,
  FinancialTransactionItem,
  FundItem,
  LinkableWorkProgramOption,
  MonthVerificationSummary,
  PeriodLockItem,
  TransactionEditBlockReason,
  TransactionsFilterSummary,
  TransactionsPaginationMeta,
} from "@/types/keuangan";
import { tenantTargetSchema } from "../kelembagaan/schemas";
import {
  buildFridayReport,
  buildFundSummaryReport,
  buildPeriodicReport,
  buildProkerRealizationReport,
  getDefaultFridayRange,
  getRangeForFriday,
  getYearRange,
} from "./reports";
import {
  canEditTransaction,
  computeAccountBalances,
  computeFundBalances,
  computePaginationMeta,
  DEFAULT_TX_PAGE_SIZE,
  extractYearMonth,
  formatTxNumber,
  getCurrentJakartaYearMonth,
  isFutureMonth,
  isLinkableWorkProgramStatus,
  MONTH_LABELS,
  validateTransferRule,
} from "./rules";
import {
  closePeriodSchema,
  createAccountSchema,
  createCategorySchema,
  createFundSchema,
  createTransactionSchema,
  financialTxTypeSchema,
  txPageSizeSchema,
  unlockPeriodSchema,
  updateAccountSchema,
  updateCategorySchema,
  updateFundSchema,
  updateTransactionSchema,
  verifyTransactionSchema,
  voidTransactionSchema,
} from "./schemas";

const LINKABLE_PROGRAM_STATUSES: WorkProgramStatus[] = ["APPROVED", "IN_PROGRESS", "COMPLETED"];

const listTransactionsFilterSchema = tenantTargetSchema
  .extend({
    q: z.string().trim().max(120).optional(),
    page: z.number().int().min(1).optional(),
    pageSize: txPageSizeSchema.optional(),
    type: financialTxTypeSchema.optional(),
    fundId: z.uuid().optional(),
    accountId: z.uuid().optional(),
    verificationStatus: z.enum(["UNVERIFIED", "VERIFIED", "NEEDS_CLARIFICATION"]).optional(),
    status: z.enum(["POSTED", "VOIDED"]).optional(),
    month: z.number().int().min(1).max(12).optional(),
    year: z.number().int().min(2000).max(2100).optional(),
  })
  .refine((v) => v.month === undefined || v.year !== undefined, {
    message: "Filter bulan wajib disertai tahun.",
    path: ["year"],
  });

function escapeLikePattern(input: string): string {
  return input.replace(/[\\%_]/g, "\\$&");
}

function createTxQueryAliases() {
  return {
    destAccount: alias(financialAccounts, "dest_account"),
    destFund: alias(funds, "dest_fund"),
    creator: alias(users, "tx_creator"),
    verifier: alias(users, "tx_verifier"),
    voider: alias(users, "tx_voider"),
  };
}

function selectTransactionsWithJoins(
  db: DbOrTx,
  aliases: ReturnType<typeof createTxQueryAliases>,
  isDepartmentScoped: boolean,
  mosqueId: string
) {
  const { destAccount, destFund, creator, verifier, voider } = aliases;
  const baseQuery = db
    .select({
      id: financialTransactions.id,
      txNumber: financialTransactions.txNumber,
      type: financialTransactions.type,
      txDate: financialTransactions.txDate,
      accountId: financialTransactions.accountId,
      accountName: financialAccounts.name,
      accountType: financialAccounts.accountType,
      destinationAccountId: financialTransactions.destinationAccountId,
      destinationAccountName: destAccount.name,
      fundId: financialTransactions.fundId,
      fundName: funds.name,
      fundRestrictionType: funds.restrictionType,
      destinationFundId: financialTransactions.destinationFundId,
      destinationFundName: destFund.name,
      destinationFundRestrictionType: destFund.restrictionType,
      categoryId: financialTransactions.categoryId,
      categoryName: transactionCategories.name,
      amount: financialTransactions.amount,
      description: financialTransactions.description,
      workProgramId: financialTransactions.workProgramId,
      workProgramTitle: workPrograms.title,
      counterpartyName: financialTransactions.counterpartyName,
      attachmentFileId: financialTransactions.attachmentFileId,
      attachmentFileName: files.originalName,
      attachmentMimeType: files.mimeType,
      attachmentSizeBytes: files.sizeBytes,
      status: financialTransactions.status,
      voidReason: financialTransactions.voidReason,
      voidedByName: voider.name,
      voidedAt: financialTransactions.voidedAt,
      verificationStatus: financialTransactions.verificationStatus,
      verifiedByName: verifier.name,
      verifiedAt: financialTransactions.verifiedAt,
      verificationNote: financialTransactions.verificationNote,
      createdByName: creator.name,
      createdAt: financialTransactions.createdAt,
    })
    .from(financialTransactions)
    .innerJoin(financialAccounts, eq(financialTransactions.accountId, financialAccounts.id))
    .leftJoin(destAccount, eq(financialTransactions.destinationAccountId, destAccount.id))
    .innerJoin(funds, eq(financialTransactions.fundId, funds.id))
    .leftJoin(destFund, eq(financialTransactions.destinationFundId, destFund.id))
    .leftJoin(
      transactionCategories,
      eq(financialTransactions.categoryId, transactionCategories.id)
    );

  const joinedQuery = isDepartmentScoped
    ? baseQuery.innerJoin(
        workPrograms,
        and(
          eq(financialTransactions.workProgramId, workPrograms.id),
          eq(workPrograms.mosqueId, mosqueId)
        )
      )
    : baseQuery.leftJoin(workPrograms, eq(financialTransactions.workProgramId, workPrograms.id));

  return joinedQuery
    .leftJoin(files, eq(financialTransactions.attachmentFileId, files.id))
    .leftJoin(creator, eq(financialTransactions.createdBy, creator.id))
    .leftJoin(verifier, eq(financialTransactions.verifiedBy, verifier.id))
    .leftJoin(voider, eq(financialTransactions.voidedBy, voider.id));
}

async function loadTransactionMasterOptions(
  db: DbOrTx,
  mosqueId: string,
  isDepartmentScoped: boolean,
  departmentId: string | null
) {
  const {
    accounts: accountRows,
    funds: fundRows,
    accountBalances,
    fundBalances,
  } = await getBalancesForMosque(db, mosqueId);

  const categories = await db
    .select()
    .from(transactionCategories)
    .where(eq(transactionCategories.mosqueId, mosqueId))
    .orderBy(
      asc(transactionCategories.type),
      desc(transactionCategories.isActive),
      asc(transactionCategories.name)
    );

  const programConditions: SQL[] = [
    eq(workPrograms.mosqueId, mosqueId),
    inArray(workPrograms.status, LINKABLE_PROGRAM_STATUSES),
  ];
  if (isDepartmentScoped && departmentId) {
    programConditions.push(eq(workPrograms.departmentId, departmentId));
  }

  const programRows: LinkableWorkProgramOption[] =
    isDepartmentScoped && !departmentId
      ? []
      : await db
          .select({
            id: workPrograms.id,
            title: workPrograms.title,
            departmentId: workPrograms.departmentId,
            departmentName: departments.name,
            status: workPrograms.status,
            budgetAmount: workPrograms.budgetAmount,
          })
          .from(workPrograms)
          .innerJoin(departments, eq(workPrograms.departmentId, departments.id))
          .where(and(...programConditions))
          .orderBy(asc(workPrograms.title));

  const lockRows = await db
    .select({ year: financialPeriodLocks.year, month: financialPeriodLocks.month })
    .from(financialPeriodLocks)
    .where(
      and(eq(financialPeriodLocks.mosqueId, mosqueId), eq(financialPeriodLocks.status, "LOCKED"))
    );
  const lockedMonths = lockRows.map((l) => toYearMonthKey(l.year, l.month));
  const lockedMonthSet = new Set(lockedMonths);

  const accounts: FinancialAccountItem[] = accountRows.map((a) => ({
    id: a.id,
    name: a.name,
    accountType: a.accountType,
    accountNumber: a.accountNumber,
    accountHolder: a.accountHolder,
    isActive: a.isActive,
    balance: accountBalances.get(a.id) ?? 0,
  }));

  const fundItems: FundItem[] = fundRows.map((f) => ({
    id: f.id,
    name: f.name,
    restrictionType: f.restrictionType,
    description: f.description,
    isActive: f.isActive,
    balance: fundBalances.get(f.id) ?? 0,
  }));

  return {
    accounts,
    funds: fundItems,
    categories,
    workPrograms: programRows,
    lockedMonths,
    lockedMonthSet,
  };
}

function isPgUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; cause?: { code?: string } };
  return e.code === "23505" || e.cause?.code === "23505";
}

function cleanOptionalText(val: string | null | undefined): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toYearMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function getMonthDateBounds(year: number, month: number): { startDate: string; endDate: string } {
  const ym = toYearMonthKey(year, month);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    startDate: `${ym}-01`,
    endDate: `${ym}-${String(lastDay).padStart(2, "0")}`,
  };
}

async function assertMosqueFileExists(tx: DbOrTx, mosqueId: string, fileId: string): Promise<void> {
  const [row] = await tx
    .select({ id: files.id, visibility: files.visibility })
    .from(files)
    .where(and(eq(files.id, fileId), eq(files.mosqueId, mosqueId)))
    .limit(1);
  if (!row || row.visibility !== "PRIVATE") {
    throw new Error("Berkas lampiran tidak ditemukan atau tidak valid pada masjid ini.");
  }
}

async function cleanupOrphanTransactionFile(
  mosqueId: string,
  fileId: string | null
): Promise<void> {
  if (!fileId) return;
  try {
    const db = getDb();
    const [txRef] = await db
      .select({ id: financialTransactions.id })
      .from(financialTransactions)
      .where(
        and(
          eq(financialTransactions.mosqueId, mosqueId),
          eq(financialTransactions.attachmentFileId, fileId)
        )
      )
      .limit(1);
    if (txRef) return;

    const [legalRef] = await db
      .select({ id: legalDocuments.id })
      .from(legalDocuments)
      .where(and(eq(legalDocuments.mosqueId, mosqueId), eq(legalDocuments.fileId, fileId)))
      .limit(1);
    if (legalRef) return;

    const [deleted] = await db
      .delete(files)
      .where(and(eq(files.id, fileId), eq(files.mosqueId, mosqueId)))
      .returning({ storageDriver: files.storageDriver, storageKey: files.storageKey });
    if (deleted) {
      await getAdapterForDriver(deleted.storageDriver).delete(deleted.storageKey);
    }
  } catch (err) {
    console.warn("Gagal membersihkan berkas transaksi lama:", err);
  }
}

async function ensureOpeningBalanceCategory(tx: DbOrTx, mosqueId: string) {
  const findCategory = () =>
    tx
      .select()
      .from(transactionCategories)
      .where(
        and(
          eq(transactionCategories.mosqueId, mosqueId),
          eq(transactionCategories.type, "INCOME"),
          eq(transactionCategories.name, OPENING_BALANCE_CATEGORY_NAME)
        )
      )
      .limit(1);

  const [existing] = await findCategory();
  if (existing) return existing;

  await tx
    .insert(transactionCategories)
    .values({
      mosqueId,
      type: "INCOME",
      name: OPENING_BALANCE_CATEGORY_NAME,
      isDefault: true,
      isActive: true,
    })
    .onConflictDoNothing();

  const [created] = await findCategory();
  if (!created) {
    throw new Error("Gagal menyiapkan kategori Saldo Awal.");
  }
  return created;
}

async function assertPeriodUnlocked(tx: DbOrTx, mosqueId: string, isoDate: string): Promise<void> {
  const { year, month } = extractYearMonth(isoDate);
  const [lock] = await tx
    .select({ status: financialPeriodLocks.status })
    .from(financialPeriodLocks)
    .where(
      and(
        eq(financialPeriodLocks.mosqueId, mosqueId),
        eq(financialPeriodLocks.year, year),
        eq(financialPeriodLocks.month, month)
      )
    )
    .limit(1);

  if (lock?.status === "LOCKED") {
    throw new Error(
      `Periode bulan ${MONTH_LABELS[month]} ${year} sudah Tutup Buku (Terkunci). Hubungi Admin/Ketua untuk membuka kembali jika diperlukan.`
    );
  }
}

async function nextTxNumber(tx: DbOrTx, mosqueId: string, year: number): Promise<string> {
  const [seqRow] = await tx
    .insert(financialTxSequences)
    .values({ mosqueId, year, lastSeq: 1 })
    .onConflictDoUpdate({
      target: [financialTxSequences.mosqueId, financialTxSequences.year],
      set: { lastSeq: sql`${financialTxSequences.lastSeq} + 1` },
    })
    .returning({ lastSeq: financialTxSequences.lastSeq });
  return formatTxNumber(year, seqRow!.lastSeq);
}

async function getBalancesForMosque(tx: DbOrTx, mosqueId: string, upToDate?: string) {
  const accounts = await tx
    .select()
    .from(financialAccounts)
    .where(eq(financialAccounts.mosqueId, mosqueId))
    .orderBy(desc(financialAccounts.isActive), asc(financialAccounts.name));

  const fundRows = await tx
    .select()
    .from(funds)
    .where(eq(funds.mosqueId, mosqueId))
    .orderBy(desc(funds.isActive), asc(funds.name));

  const txConditions: SQL[] = [
    eq(financialTransactions.mosqueId, mosqueId),
    eq(financialTransactions.status, "POSTED"),
  ];
  if (upToDate) {
    txConditions.push(lte(financialTransactions.txDate, upToDate));
  }

  const postedTxs = await tx
    .select({
      type: financialTransactions.type,
      status: financialTransactions.status,
      accountId: financialTransactions.accountId,
      destinationAccountId: financialTransactions.destinationAccountId,
      fundId: financialTransactions.fundId,
      destinationFundId: financialTransactions.destinationFundId,
      amount: financialTransactions.amount,
    })
    .from(financialTransactions)
    .where(and(...txConditions));

  const accountBalances = computeAccountBalances(accounts, postedTxs);
  const fundBalances = computeFundBalances(fundRows, postedTxs);

  return { accounts, funds: fundRows, accountBalances, fundBalances };
}

export const listFinanceAccountsFn = createServerFn({ method: "GET" })
  .validator(tenantTargetSchema.optional())
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member } = await requireMosqueAccess(
      headers,
      { slug: data?.slug },
      "finance_master:read"
    );
    const role = member.role as MosqueRole;
    const db = getDb();

    const {
      accounts,
      funds: fundRows,
      accountBalances,
    } = await getBalancesForMosque(db, mosque.id);

    const accountItems: FinancialAccountItem[] = accounts.map((a) => ({
      id: a.id,
      name: a.name,
      accountType: a.accountType,
      accountNumber: a.accountNumber,
      accountHolder: a.accountHolder,
      isActive: a.isActive,
      balance: accountBalances.get(a.id) ?? 0,
    }));

    return {
      mosque: { id: mosque.id, name: mosque.name, slug: mosque.slug },
      role,
      canManage: hasPermission(role, "finance_master:create"),
      accounts: accountItems,
      activeFunds: fundRows
        .filter((f) => f.isActive)
        .map((f) => ({ id: f.id, name: f.name, restrictionType: f.restrictionType })),
    };
  });

const accountFormDataInputSchema = tenantTargetSchema.extend({
  accountId: z.string().trim().min(1).optional(),
});

export const getFinanceAccountFormDataFn = createServerFn({ method: "GET" })
  .validator(accountFormDataInputSchema.optional())
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const requiredPermission = data?.accountId ? "finance_master:update" : "finance_master:create";
    const { mosque, member } = await requireMosqueAccess(
      headers,
      { slug: data?.slug },
      requiredPermission
    );
    const role = member.role as MosqueRole;
    const db = getDb();
    const mosqueInfo = { id: mosque.id, name: mosque.name, slug: mosque.slug };

    if (!data?.accountId) {
      const activeFunds: Pick<FundItem, "id" | "name" | "restrictionType">[] = await db
        .select({
          id: funds.id,
          name: funds.name,
          restrictionType: funds.restrictionType,
        })
        .from(funds)
        .where(and(eq(funds.mosqueId, mosque.id), eq(funds.isActive, true)))
        .orderBy(asc(funds.name));

      return {
        mosque: mosqueInfo,
        role,
        account: null as Pick<
          FinancialAccountItem,
          "id" | "name" | "accountType" | "accountNumber" | "accountHolder" | "isActive"
        > | null,
        activeFunds,
        notFound: false,
      };
    }

    const parsedId = z.uuid().safeParse(data.accountId);
    if (!parsedId.success) {
      return {
        mosque: mosqueInfo,
        role,
        account: null as Pick<
          FinancialAccountItem,
          "id" | "name" | "accountType" | "accountNumber" | "accountHolder" | "isActive"
        > | null,
        activeFunds: [] as Pick<FundItem, "id" | "name" | "restrictionType">[],
        notFound: true,
      };
    }

    const [row] = await db
      .select({
        id: financialAccounts.id,
        name: financialAccounts.name,
        accountType: financialAccounts.accountType,
        accountNumber: financialAccounts.accountNumber,
        accountHolder: financialAccounts.accountHolder,
        isActive: financialAccounts.isActive,
      })
      .from(financialAccounts)
      .where(
        and(eq(financialAccounts.id, parsedId.data), eq(financialAccounts.mosqueId, mosque.id))
      )
      .limit(1);

    if (!row) {
      return {
        mosque: mosqueInfo,
        role,
        account: null as Pick<
          FinancialAccountItem,
          "id" | "name" | "accountType" | "accountNumber" | "accountHolder" | "isActive"
        > | null,
        activeFunds: [] as Pick<FundItem, "id" | "name" | "restrictionType">[],
        notFound: true,
      };
    }

    return {
      mosque: mosqueInfo,
      role,
      account: row as Pick<
        FinancialAccountItem,
        "id" | "name" | "accountType" | "accountNumber" | "accountHolder" | "isActive"
      > | null,
      activeFunds: [] as Pick<FundItem, "id" | "name" | "restrictionType">[],
      notFound: false,
    };
  });

export const createFinanceAccountFn = createServerFn({ method: "POST" })
  .validator(createAccountSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "finance_master:create"
    );

    const db = getDb();
    try {
      return await db.transaction(async (tx) => {
        const [account] = await tx
          .insert(financialAccounts)
          .values({
            mosqueId: mosque.id,
            name: data.name,
            accountType: data.accountType,
            accountNumber: cleanOptionalText(data.accountNumber),
            accountHolder: cleanOptionalText(data.accountHolder),
            isActive: true,
          })
          .returning();

        await auditService.record(tx, {
          mosqueId: mosque.id,
          actorUserId: user.id,
          action: "FINANCIAL_ACCOUNT_CREATED",
          entityType: "FINANCIAL_ACCOUNT",
          entityId: account!.id,
          afterData: {
            name: account!.name,
            accountType: account!.accountType,
            accountNumber: account!.accountNumber,
            accountHolder: account!.accountHolder,
            isActive: account!.isActive,
          },
        });

        let openingTxId: string | null = null;
        if (data.openingBalance > 0) {
          const openingDate = cleanOptionalText(data.openingDate);
          const openingFundId = cleanOptionalText(data.openingFundId);
          if (!openingDate || !openingFundId) {
            throw new Error("Tanggal dan pos dana saldo awal wajib diisi.");
          }

          await assertPeriodUnlocked(tx, mosque.id, openingDate);

          const [fund] = await tx
            .select()
            .from(funds)
            .where(and(eq(funds.id, openingFundId), eq(funds.mosqueId, mosque.id)))
            .limit(1);
          if (!fund || !fund.isActive) {
            throw new Error("Pos dana saldo awal tidak ditemukan atau sudah tidak aktif.");
          }

          const openingCat = await ensureOpeningBalanceCategory(tx, mosque.id);
          const { year } = extractYearMonth(openingDate);
          const txNumber = await nextTxNumber(tx, mosque.id, year);

          const [openingTx] = await tx
            .insert(financialTransactions)
            .values({
              mosqueId: mosque.id,
              txNumber,
              type: "INCOME",
              txDate: openingDate,
              accountId: account!.id,
              fundId: fund.id,
              categoryId: openingCat.id,
              amount: data.openingBalance,
              description: `Saldo awal akun ${account!.name}`,
              status: "POSTED",
              verificationStatus: "UNVERIFIED",
              createdBy: user.id,
            })
            .returning();

          openingTxId = openingTx!.id;

          await auditService.record(tx, {
            mosqueId: mosque.id,
            actorUserId: user.id,
            action: "FINANCIAL_TX_CREATED",
            entityType: "FINANCIAL_TRANSACTION",
            entityId: openingTx!.id,
            afterData: {
              txNumber: openingTx!.txNumber,
              type: openingTx!.type,
              txDate: openingTx!.txDate,
              accountId: openingTx!.accountId,
              fundId: openingTx!.fundId,
              categoryId: openingTx!.categoryId,
              amount: openingTx!.amount,
              description: openingTx!.description,
            },
            reason: "Saldo awal akun",
          });
        }

        return { id: account!.id, openingTxId };
      });
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new Error(`Akun kas/bank "${data.name}" sudah ada pada masjid ini.`, { cause: err });
      }
      throw err;
    }
  });

export const updateFinanceAccountFn = createServerFn({ method: "POST" })
  .validator(updateAccountSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "finance_master:update"
    );

    const db = getDb();
    try {
      await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(financialAccounts)
          .where(and(eq(financialAccounts.id, data.id), eq(financialAccounts.mosqueId, mosque.id)))
          .limit(1);
        if (!existing) {
          throw new Error("Akun kas/bank tidak ditemukan.");
        }

        const nextValues = {
          name: data.name,
          accountType: data.accountType,
          accountNumber: cleanOptionalText(data.accountNumber),
          accountHolder: cleanOptionalText(data.accountHolder),
          isActive: data.isActive,
          updatedAt: new Date(),
        };

        await tx
          .update(financialAccounts)
          .set(nextValues)
          .where(
            and(eq(financialAccounts.id, existing.id), eq(financialAccounts.mosqueId, mosque.id))
          );

        await auditService.record(tx, {
          mosqueId: mosque.id,
          actorUserId: user.id,
          action: "FINANCIAL_ACCOUNT_UPDATED",
          entityType: "FINANCIAL_ACCOUNT",
          entityId: existing.id,
          beforeData: {
            name: existing.name,
            accountType: existing.accountType,
            accountNumber: existing.accountNumber,
            accountHolder: existing.accountHolder,
            isActive: existing.isActive,
          },
          afterData: {
            name: nextValues.name,
            accountType: nextValues.accountType,
            accountNumber: nextValues.accountNumber,
            accountHolder: nextValues.accountHolder,
            isActive: nextValues.isActive,
          },
        });
      });
      return { ok: true };
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new Error(`Akun kas/bank "${data.name}" sudah ada pada masjid ini.`, { cause: err });
      }
      throw err;
    }
  });

export const listFundsAndCategoriesFn = createServerFn({ method: "GET" })
  .validator(tenantTargetSchema.optional())
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member } = await requireMosqueAccess(
      headers,
      { slug: data?.slug },
      "finance_master:read"
    );
    const role = member.role as MosqueRole;
    const db = getDb();

    const { funds: fundRows, fundBalances } = await getBalancesForMosque(db, mosque.id);
    const categories = await db
      .select()
      .from(transactionCategories)
      .where(eq(transactionCategories.mosqueId, mosque.id))
      .orderBy(
        asc(transactionCategories.type),
        desc(transactionCategories.isActive),
        asc(transactionCategories.name)
      );

    const fundItems: FundItem[] = fundRows.map((f) => ({
      id: f.id,
      name: f.name,
      restrictionType: f.restrictionType,
      description: f.description,
      isActive: f.isActive,
      balance: fundBalances.get(f.id) ?? 0,
    }));

    return {
      mosque: { id: mosque.id, name: mosque.name, slug: mosque.slug },
      role,
      canManage: hasPermission(role, "finance_master:create"),
      funds: fundItems,
      categories,
    };
  });

export const createFundFn = createServerFn({ method: "POST" })
  .validator(createFundSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "finance_master:create"
    );

    const db = getDb();
    try {
      const created = await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(funds)
          .values({
            mosqueId: mosque.id,
            name: data.name,
            restrictionType: data.restrictionType,
            description: cleanOptionalText(data.description),
            isActive: data.isActive,
          })
          .returning();

        await auditService.record(tx, {
          mosqueId: mosque.id,
          actorUserId: user.id,
          action: "FUND_CREATED",
          entityType: "FUND",
          entityId: row!.id,
          afterData: {
            name: row!.name,
            restrictionType: row!.restrictionType,
            description: row!.description,
            isActive: row!.isActive,
          },
        });
        return row!;
      });
      return { id: created.id };
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new Error(`Pos dana "${data.name}" sudah ada pada masjid ini.`, { cause: err });
      }
      throw err;
    }
  });

export const updateFundFn = createServerFn({ method: "POST" })
  .validator(updateFundSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "finance_master:update"
    );

    const db = getDb();
    try {
      await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(funds)
          .where(and(eq(funds.id, data.id), eq(funds.mosqueId, mosque.id)))
          .limit(1);
        if (!existing) {
          throw new Error("Pos dana tidak ditemukan.");
        }

        const nextValues = {
          name: data.name,
          restrictionType: data.restrictionType,
          description: cleanOptionalText(data.description),
          isActive: data.isActive,
        };

        await tx
          .update(funds)
          .set(nextValues)
          .where(and(eq(funds.id, existing.id), eq(funds.mosqueId, mosque.id)));

        await auditService.record(tx, {
          mosqueId: mosque.id,
          actorUserId: user.id,
          action: "FUND_UPDATED",
          entityType: "FUND",
          entityId: existing.id,
          beforeData: {
            name: existing.name,
            restrictionType: existing.restrictionType,
            description: existing.description,
            isActive: existing.isActive,
          },
          afterData: nextValues,
        });
      });
      return { ok: true };
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new Error(`Pos dana "${data.name}" sudah ada pada masjid ini.`, { cause: err });
      }
      throw err;
    }
  });

export const createCategoryFn = createServerFn({ method: "POST" })
  .validator(createCategorySchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "finance_master:create"
    );

    const db = getDb();
    try {
      const created = await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(transactionCategories)
          .values({
            mosqueId: mosque.id,
            type: data.type,
            name: data.name,
            isDefault: false,
            isActive: data.isActive,
          })
          .returning();

        await auditService.record(tx, {
          mosqueId: mosque.id,
          actorUserId: user.id,
          action: "TX_CATEGORY_CREATED",
          entityType: "TRANSACTION_CATEGORY",
          entityId: row!.id,
          afterData: {
            type: row!.type,
            name: row!.name,
            isActive: row!.isActive,
          },
        });
        return row!;
      });
      return { id: created.id };
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new Error(`Kategori "${data.name}" untuk jenis ini sudah ada.`, { cause: err });
      }
      throw err;
    }
  });

export const updateCategoryFn = createServerFn({ method: "POST" })
  .validator(updateCategorySchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "finance_master:update"
    );

    const db = getDb();
    try {
      await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(transactionCategories)
          .where(
            and(
              eq(transactionCategories.id, data.id),
              eq(transactionCategories.mosqueId, mosque.id)
            )
          )
          .limit(1);
        if (!existing) {
          throw new Error("Kategori transaksi tidak ditemukan.");
        }

        const nextType = data.type ?? existing.type;
        if (nextType !== existing.type) {
          const [usedTx] = await tx
            .select({ id: financialTransactions.id })
            .from(financialTransactions)
            .where(
              and(
                eq(financialTransactions.mosqueId, mosque.id),
                eq(financialTransactions.categoryId, existing.id)
              )
            )
            .limit(1);
          if (usedTx) {
            throw new Error(
              "Jenis kategori tidak dapat diubah karena sudah digunakan pada transaksi."
            );
          }
        }

        const nextValues = {
          type: nextType,
          name: data.name,
          isActive: data.isActive,
        };

        await tx
          .update(transactionCategories)
          .set(nextValues)
          .where(
            and(
              eq(transactionCategories.id, existing.id),
              eq(transactionCategories.mosqueId, mosque.id)
            )
          );

        await auditService.record(tx, {
          mosqueId: mosque.id,
          actorUserId: user.id,
          action: "TX_CATEGORY_UPDATED",
          entityType: "TRANSACTION_CATEGORY",
          entityId: existing.id,
          beforeData: {
            type: existing.type,
            name: existing.name,
            isActive: existing.isActive,
          },
          afterData: nextValues,
        });
      });
      return { ok: true };
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new Error(`Kategori "${data.name}" untuk jenis ini sudah ada.`, { cause: err });
      }
      throw err;
    }
  });

export const listTransactionsFn = createServerFn({ method: "GET" })
  .validator(listTransactionsFilterSchema.optional())
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member } = await requireMosqueAccess(headers, { slug: data?.slug });
    const role = member.role as MosqueRole;
    const canReadAll = hasPermission(role, "transaction:read");
    const canReadOwn = hasPermission(role, "transaction:read_own_program");

    if (!canReadAll && !canReadOwn) {
      throw new HttpError(
        403,
        "INSUFFICIENT_PERMISSION",
        "Peran Anda tidak memiliki izin untuk melihat daftar transaksi."
      );
    }

    const isDepartmentScoped = !canReadAll && canReadOwn;
    const db = getDb();
    const requestedPage = data?.page ?? 1;
    const requestedPageSize = data?.pageSize ?? DEFAULT_TX_PAGE_SIZE;

    const master = await loadTransactionMasterOptions(
      db,
      mosque.id,
      isDepartmentScoped,
      member.departmentId
    );

    let transactions: FinancialTransactionItem[] = [];
    let pagination: TransactionsPaginationMeta = computePaginationMeta(0, 1, requestedPageSize);
    let summary: TransactionsFilterSummary = {
      totalIncome: 0,
      totalExpense: 0,
      verifiedCount: 0,
      unverifiedCount: 0,
      clarificationCount: 0,
    };

    if (!isDepartmentScoped || member.departmentId) {
      const aliases = createTxQueryAliases();
      const { destAccount, destFund } = aliases;
      const conditions: SQL[] = [eq(financialTransactions.mosqueId, mosque.id)];

      if (data?.q && data.q.length > 0) {
        const pattern = `%${escapeLikePattern(data.q)}%`;
        conditions.push(
          or(
            ilike(financialTransactions.txNumber, pattern),
            ilike(financialTransactions.description, pattern),
            ilike(financialTransactions.counterpartyName, pattern),
            ilike(workPrograms.title, pattern),
            ilike(financialAccounts.name, pattern),
            ilike(destAccount.name, pattern),
            ilike(funds.name, pattern),
            ilike(destFund.name, pattern),
            ilike(transactionCategories.name, pattern)
          )!
        );
      }
      if (data?.type) conditions.push(eq(financialTransactions.type, data.type));
      if (data?.status) conditions.push(eq(financialTransactions.status, data.status));
      if (data?.verificationStatus) {
        conditions.push(eq(financialTransactions.verificationStatus, data.verificationStatus));
      }
      if (data?.accountId) {
        conditions.push(
          or(
            eq(financialTransactions.accountId, data.accountId),
            eq(financialTransactions.destinationAccountId, data.accountId)
          )!
        );
      }
      if (data?.fundId) {
        conditions.push(
          or(
            eq(financialTransactions.fundId, data.fundId),
            eq(financialTransactions.destinationFundId, data.fundId)
          )!
        );
      }
      if (data?.year && data?.month) {
        const { startDate, endDate } = getMonthDateBounds(data.year, data.month);
        conditions.push(
          gte(financialTransactions.txDate, startDate),
          lte(financialTransactions.txDate, endDate)
        );
      } else if (data?.year) {
        conditions.push(
          gte(financialTransactions.txDate, `${data.year}-01-01`),
          lte(financialTransactions.txDate, `${data.year}-12-31`)
        );
      }

      if (isDepartmentScoped && member.departmentId) {
        conditions.push(eq(workPrograms.departmentId, member.departmentId));
      }

      const whereClause = and(...conditions);

      const aggBaseQuery = db
        .select({
          totalCount: sql<number>`count(*)::int`,
          totalIncome: sql<string>`coalesce(sum(${financialTransactions.amount}) filter (where ${financialTransactions.status} = 'POSTED' and ${financialTransactions.type} = 'INCOME'), 0)::bigint`,
          totalExpense: sql<string>`coalesce(sum(${financialTransactions.amount}) filter (where ${financialTransactions.status} = 'POSTED' and ${financialTransactions.type} = 'EXPENSE'), 0)::bigint`,
          verifiedCount: sql<number>`count(*) filter (where ${financialTransactions.status} = 'POSTED' and ${financialTransactions.verificationStatus} = 'VERIFIED')::int`,
          unverifiedCount: sql<number>`count(*) filter (where ${financialTransactions.status} = 'POSTED' and ${financialTransactions.verificationStatus} = 'UNVERIFIED')::int`,
          clarificationCount: sql<number>`count(*) filter (where ${financialTransactions.status} = 'POSTED' and ${financialTransactions.verificationStatus} = 'NEEDS_CLARIFICATION')::int`,
        })
        .from(financialTransactions)
        .innerJoin(financialAccounts, eq(financialTransactions.accountId, financialAccounts.id))
        .leftJoin(destAccount, eq(financialTransactions.destinationAccountId, destAccount.id))
        .innerJoin(funds, eq(financialTransactions.fundId, funds.id))
        .leftJoin(destFund, eq(financialTransactions.destinationFundId, destFund.id))
        .leftJoin(
          transactionCategories,
          eq(financialTransactions.categoryId, transactionCategories.id)
        );

      const aggJoinedQuery = isDepartmentScoped
        ? aggBaseQuery.innerJoin(
            workPrograms,
            and(
              eq(financialTransactions.workProgramId, workPrograms.id),
              eq(workPrograms.mosqueId, mosque.id)
            )
          )
        : aggBaseQuery.leftJoin(
            workPrograms,
            eq(financialTransactions.workProgramId, workPrograms.id)
          );

      const [aggRow] = await aggJoinedQuery.where(whereClause);
      const totalCount = aggRow?.totalCount ?? 0;

      summary = {
        totalIncome: Number(aggRow?.totalIncome ?? 0),
        totalExpense: Number(aggRow?.totalExpense ?? 0),
        verifiedCount: aggRow?.verifiedCount ?? 0,
        unverifiedCount: aggRow?.unverifiedCount ?? 0,
        clarificationCount: aggRow?.clarificationCount ?? 0,
      };

      pagination = computePaginationMeta(totalCount, requestedPage, requestedPageSize);

      if (totalCount > 0) {
        const rows = await selectTransactionsWithJoins(db, aliases, isDepartmentScoped, mosque.id)
          .where(whereClause)
          .orderBy(
            desc(financialTransactions.txDate),
            desc(financialTransactions.createdAt),
            desc(financialTransactions.id)
          )
          .limit(pagination.pageSize)
          .offset((pagination.page - 1) * pagination.pageSize);

        transactions = rows.map((row) => ({
          ...row,
          isPeriodLocked: master.lockedMonthSet.has(row.txDate.slice(0, 7)),
        }));
      }
    }

    return {
      mosque: { id: mosque.id, name: mosque.name, slug: mosque.slug },
      role,
      canCreate: hasPermission(role, "transaction:create"),
      canEdit: hasPermission(role, "transaction:update"),
      canVoid: hasPermission(role, "transaction:void"),
      canVerify: hasPermission(role, "transaction:verify"),
      isDepartmentScoped,
      transactions,
      accounts: master.accounts,
      funds: master.funds,
      categories: master.categories,
      workPrograms: master.workPrograms,
      lockedMonths: master.lockedMonths,
      pagination,
      summary,
    };
  });

const transactionFormDataInputSchema = tenantTargetSchema.extend({
  transactionId: z.string().trim().min(1).optional(),
});

export const getTransactionFormDataFn = createServerFn({ method: "GET" })
  .validator(transactionFormDataInputSchema.optional())
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const requiredPermission = data?.transactionId ? "transaction:update" : "transaction:create";
    const { mosque, member } = await requireMosqueAccess(
      headers,
      { slug: data?.slug },
      requiredPermission
    );
    const role = member.role as MosqueRole;
    const db = getDb();

    const master = await loadTransactionMasterOptions(db, mosque.id, false, null);
    const baseResult = {
      mosque: { id: mosque.id, name: mosque.name, slug: mosque.slug },
      role,
      accounts: master.accounts,
      funds: master.funds,
      categories: master.categories,
      workPrograms: master.workPrograms,
    };

    if (!data?.transactionId) {
      return {
        ...baseResult,
        transaction: null as FinancialTransactionItem | null,
        editBlockReason: null as TransactionEditBlockReason | null,
      };
    }

    const parsedId = z.uuid().safeParse(data.transactionId);
    if (!parsedId.success) {
      return {
        ...baseResult,
        transaction: null as FinancialTransactionItem | null,
        editBlockReason: "NOT_FOUND" as TransactionEditBlockReason,
      };
    }

    const aliases = createTxQueryAliases();
    const [row] = await selectTransactionsWithJoins(db, aliases, false, mosque.id)
      .where(
        and(
          eq(financialTransactions.mosqueId, mosque.id),
          eq(financialTransactions.id, parsedId.data)
        )
      )
      .limit(1);

    if (!row) {
      return {
        ...baseResult,
        transaction: null as FinancialTransactionItem | null,
        editBlockReason: "NOT_FOUND" as TransactionEditBlockReason,
      };
    }

    const transaction: FinancialTransactionItem = {
      ...row,
      isPeriodLocked: master.lockedMonthSet.has(row.txDate.slice(0, 7)),
    };

    let editBlockReason: TransactionEditBlockReason | null = null;
    if (transaction.status === "VOIDED") {
      editBlockReason = "VOIDED";
    } else if (transaction.verificationStatus === "VERIFIED") {
      editBlockReason = "VERIFIED";
    } else if (transaction.isPeriodLocked) {
      editBlockReason = "PERIOD_LOCKED";
    }

    return {
      ...baseResult,
      transaction,
      editBlockReason,
    };
  });

export const createTransactionFn = createServerFn({ method: "POST" })
  .validator(createTransactionSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "transaction:create"
    );

    const db = getDb();
    return db.transaction(async (tx) => {
      await assertPeriodUnlocked(tx, mosque.id, data.txDate);

      const [account] = await tx
        .select()
        .from(financialAccounts)
        .where(
          and(eq(financialAccounts.id, data.accountId), eq(financialAccounts.mosqueId, mosque.id))
        )
        .limit(1);
      if (!account || !account.isActive) {
        throw new Error("Akun kas/bank sumber tidak ditemukan atau sudah tidak aktif.");
      }

      const [fund] = await tx
        .select()
        .from(funds)
        .where(and(eq(funds.id, data.fundId), eq(funds.mosqueId, mosque.id)))
        .limit(1);
      if (!fund || !fund.isActive) {
        throw new Error("Pos dana sumber tidak ditemukan atau sudah tidak aktif.");
      }

      const attachmentFileId = cleanOptionalText(data.attachmentFileId);
      if (attachmentFileId) {
        await assertMosqueFileExists(tx, mosque.id, attachmentFileId);
      }

      const destinationAccountId = cleanOptionalText(data.destinationAccountId);
      const destinationFundId = cleanOptionalText(data.destinationFundId);
      const categoryId = cleanOptionalText(data.categoryId);
      const workProgramId = cleanOptionalText(data.workProgramId);
      const transferReason = cleanOptionalText(data.restrictionTransferReason);
      let auditReason: string | null = null;

      if (data.type === "TRANSFER") {
        if (!destinationAccountId || !destinationFundId) {
          throw new Error("Akun tujuan dan pos dana tujuan wajib diisi untuk transfer.");
        }

        const [destAccount] = await tx
          .select()
          .from(financialAccounts)
          .where(
            and(
              eq(financialAccounts.id, destinationAccountId),
              eq(financialAccounts.mosqueId, mosque.id)
            )
          )
          .limit(1);
        if (!destAccount || !destAccount.isActive) {
          throw new Error("Akun kas/bank tujuan tidak ditemukan atau sudah tidak aktif.");
        }

        const [destFund] = await tx
          .select()
          .from(funds)
          .where(and(eq(funds.id, destinationFundId), eq(funds.mosqueId, mosque.id)))
          .limit(1);
        if (!destFund || !destFund.isActive) {
          throw new Error("Pos dana tujuan tidak ditemukan atau sudah tidak aktif.");
        }

        const rule = validateTransferRule({
          accountId: account.id,
          destinationAccountId: destAccount.id,
          fundId: fund.id,
          destinationFundId: destFund.id,
          sourceFundRestriction: fund.restrictionType,
          destinationFundRestriction: destFund.restrictionType,
          transferReason,
        });
        if (!rule.ok) {
          throw new Error(rule.message);
        }
        if (rule.isRestrictedToUnrestricted) {
          auditReason = transferReason;
        }
      } else {
        if (!categoryId) {
          throw new Error("Kategori transaksi wajib dipilih.");
        }
        const [category] = await tx
          .select()
          .from(transactionCategories)
          .where(
            and(
              eq(transactionCategories.id, categoryId),
              eq(transactionCategories.mosqueId, mosque.id)
            )
          )
          .limit(1);
        if (!category || !category.isActive) {
          throw new Error("Kategori transaksi tidak ditemukan atau sudah tidak aktif.");
        }
        if (category.type !== data.type) {
          throw new Error("Kategori tidak sesuai dengan jenis transaksi.");
        }

        if (workProgramId) {
          const [program] = await tx
            .select({ id: workPrograms.id, status: workPrograms.status })
            .from(workPrograms)
            .where(and(eq(workPrograms.id, workProgramId), eq(workPrograms.mosqueId, mosque.id)))
            .limit(1);
          if (!program) {
            throw new Error("Program kerja tidak ditemukan pada masjid ini.");
          }
          if (!isLinkableWorkProgramStatus(program.status)) {
            throw new Error(
              "Hanya program kerja berstatus Disetujui, Berjalan, atau Selesai yang dapat ditautkan."
            );
          }
        }
      }

      const { year } = extractYearMonth(data.txDate);
      const txNumber = await nextTxNumber(tx, mosque.id, year);

      const [created] = await tx
        .insert(financialTransactions)
        .values({
          mosqueId: mosque.id,
          txNumber,
          type: data.type,
          txDate: data.txDate,
          accountId: account.id,
          destinationAccountId: data.type === "TRANSFER" ? destinationAccountId : null,
          fundId: fund.id,
          destinationFundId: data.type === "TRANSFER" ? destinationFundId : null,
          categoryId: data.type === "TRANSFER" ? null : categoryId,
          amount: data.amount,
          description: data.description,
          workProgramId: data.type === "TRANSFER" ? null : workProgramId,
          counterpartyName:
            data.type === "TRANSFER" ? null : cleanOptionalText(data.counterpartyName),
          attachmentFileId,
          status: "POSTED",
          verificationStatus: "UNVERIFIED",
          createdBy: user.id,
        })
        .returning();

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "FINANCIAL_TX_CREATED",
        entityType: "FINANCIAL_TRANSACTION",
        entityId: created!.id,
        afterData: {
          txNumber: created!.txNumber,
          type: created!.type,
          txDate: created!.txDate,
          accountId: created!.accountId,
          destinationAccountId: created!.destinationAccountId,
          fundId: created!.fundId,
          destinationFundId: created!.destinationFundId,
          categoryId: created!.categoryId,
          amount: created!.amount,
          description: created!.description,
          workProgramId: created!.workProgramId,
          counterpartyName: created!.counterpartyName,
          attachmentFileId: created!.attachmentFileId,
        },
        reason: auditReason,
      });

      return { id: created!.id, txNumber: created!.txNumber };
    });
  });

export const updateTransactionFn = createServerFn({ method: "POST" })
  .validator(updateTransactionSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "transaction:update"
    );

    const db = getDb();
    let oldAttachmentToCleanup: string | null = null;

    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(financialTransactions)
        .where(
          and(eq(financialTransactions.id, data.id), eq(financialTransactions.mosqueId, mosque.id))
        )
        .limit(1);
      if (!existing) {
        throw new Error("Transaksi tidak ditemukan.");
      }
      if (!canEditTransaction(existing)) {
        throw new Error(
          "Transaksi yang sudah dibatalkan (Void) atau sudah terverifikasi tidak dapat diubah."
        );
      }

      await assertPeriodUnlocked(tx, mosque.id, existing.txDate);
      if (data.txDate !== existing.txDate) {
        await assertPeriodUnlocked(tx, mosque.id, data.txDate);
      }

      const [account] = await tx
        .select()
        .from(financialAccounts)
        .where(
          and(eq(financialAccounts.id, data.accountId), eq(financialAccounts.mosqueId, mosque.id))
        )
        .limit(1);
      if (!account || (!account.isActive && account.id !== existing.accountId)) {
        throw new Error("Akun kas/bank sumber tidak ditemukan atau sudah tidak aktif.");
      }

      const [fund] = await tx
        .select()
        .from(funds)
        .where(and(eq(funds.id, data.fundId), eq(funds.mosqueId, mosque.id)))
        .limit(1);
      if (!fund || (!fund.isActive && fund.id !== existing.fundId)) {
        throw new Error("Pos dana sumber tidak ditemukan atau sudah tidak aktif.");
      }

      const nextAttachmentFileId = cleanOptionalText(data.attachmentFileId);
      if (nextAttachmentFileId && nextAttachmentFileId !== existing.attachmentFileId) {
        await assertMosqueFileExists(tx, mosque.id, nextAttachmentFileId);
      }

      const destinationAccountId = cleanOptionalText(data.destinationAccountId);
      const destinationFundId = cleanOptionalText(data.destinationFundId);
      const categoryId = cleanOptionalText(data.categoryId);
      const workProgramId = cleanOptionalText(data.workProgramId);
      const transferReason = cleanOptionalText(data.restrictionTransferReason);
      let auditReason: string | null = null;

      if (data.type === "TRANSFER") {
        if (!destinationAccountId || !destinationFundId) {
          throw new Error("Akun tujuan dan pos dana tujuan wajib diisi untuk transfer.");
        }

        const [destAccount] = await tx
          .select()
          .from(financialAccounts)
          .where(
            and(
              eq(financialAccounts.id, destinationAccountId),
              eq(financialAccounts.mosqueId, mosque.id)
            )
          )
          .limit(1);
        if (
          !destAccount ||
          (!destAccount.isActive && destAccount.id !== existing.destinationAccountId)
        ) {
          throw new Error("Akun kas/bank tujuan tidak ditemukan atau sudah tidak aktif.");
        }

        const [destFund] = await tx
          .select()
          .from(funds)
          .where(and(eq(funds.id, destinationFundId), eq(funds.mosqueId, mosque.id)))
          .limit(1);
        if (!destFund || (!destFund.isActive && destFund.id !== existing.destinationFundId)) {
          throw new Error("Pos dana tujuan tidak ditemukan atau sudah tidak aktif.");
        }

        const rule = validateTransferRule({
          accountId: account.id,
          destinationAccountId: destAccount.id,
          fundId: fund.id,
          destinationFundId: destFund.id,
          sourceFundRestriction: fund.restrictionType,
          destinationFundRestriction: destFund.restrictionType,
          transferReason,
        });
        if (!rule.ok) {
          throw new Error(rule.message);
        }
        if (rule.isRestrictedToUnrestricted) {
          auditReason = transferReason;
        }
      } else {
        if (!categoryId) {
          throw new Error("Kategori transaksi wajib dipilih.");
        }
        const [category] = await tx
          .select()
          .from(transactionCategories)
          .where(
            and(
              eq(transactionCategories.id, categoryId),
              eq(transactionCategories.mosqueId, mosque.id)
            )
          )
          .limit(1);
        if (!category || (!category.isActive && category.id !== existing.categoryId)) {
          throw new Error("Kategori transaksi tidak ditemukan atau sudah tidak aktif.");
        }
        if (category.type !== data.type) {
          throw new Error("Kategori tidak sesuai dengan jenis transaksi.");
        }

        if (workProgramId) {
          const [program] = await tx
            .select({ id: workPrograms.id, status: workPrograms.status })
            .from(workPrograms)
            .where(and(eq(workPrograms.id, workProgramId), eq(workPrograms.mosqueId, mosque.id)))
            .limit(1);
          if (!program) {
            throw new Error("Program kerja tidak ditemukan pada masjid ini.");
          }
          if (
            program.id !== existing.workProgramId &&
            !isLinkableWorkProgramStatus(program.status)
          ) {
            throw new Error(
              "Hanya program kerja berstatus Disetujui, Berjalan, atau Selesai yang dapat ditautkan."
            );
          }
        }
      }

      const resetVerification = existing.verificationStatus === "NEEDS_CLARIFICATION";
      const nextValues = {
        type: data.type,
        txDate: data.txDate,
        accountId: account.id,
        destinationAccountId: data.type === "TRANSFER" ? destinationAccountId : null,
        fundId: fund.id,
        destinationFundId: data.type === "TRANSFER" ? destinationFundId : null,
        categoryId: data.type === "TRANSFER" ? null : categoryId,
        amount: data.amount,
        description: data.description,
        workProgramId: data.type === "TRANSFER" ? null : workProgramId,
        counterpartyName:
          data.type === "TRANSFER" ? null : cleanOptionalText(data.counterpartyName),
        attachmentFileId: nextAttachmentFileId,
        ...(resetVerification
          ? {
              verificationStatus: "UNVERIFIED" as const,
              verifiedBy: null,
              verifiedAt: null,
              verificationNote: null,
            }
          : {}),
        updatedAt: new Date(),
      };

      await tx
        .update(financialTransactions)
        .set(nextValues)
        .where(
          and(
            eq(financialTransactions.id, existing.id),
            eq(financialTransactions.mosqueId, mosque.id)
          )
        );

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "FINANCIAL_TX_UPDATED",
        entityType: "FINANCIAL_TRANSACTION",
        entityId: existing.id,
        beforeData: {
          type: existing.type,
          txDate: existing.txDate,
          accountId: existing.accountId,
          destinationAccountId: existing.destinationAccountId,
          fundId: existing.fundId,
          destinationFundId: existing.destinationFundId,
          categoryId: existing.categoryId,
          amount: existing.amount,
          description: existing.description,
          workProgramId: existing.workProgramId,
          counterpartyName: existing.counterpartyName,
          attachmentFileId: existing.attachmentFileId,
          verificationStatus: existing.verificationStatus,
          verificationNote: existing.verificationNote,
        },
        afterData: {
          type: nextValues.type,
          txDate: nextValues.txDate,
          accountId: nextValues.accountId,
          destinationAccountId: nextValues.destinationAccountId,
          fundId: nextValues.fundId,
          destinationFundId: nextValues.destinationFundId,
          categoryId: nextValues.categoryId,
          amount: nextValues.amount,
          description: nextValues.description,
          workProgramId: nextValues.workProgramId,
          counterpartyName: nextValues.counterpartyName,
          attachmentFileId: nextValues.attachmentFileId,
          verificationStatus: resetVerification ? "UNVERIFIED" : existing.verificationStatus,
        },
        reason: auditReason,
      });

      if (existing.attachmentFileId && existing.attachmentFileId !== nextAttachmentFileId) {
        oldAttachmentToCleanup = existing.attachmentFileId;
      }
    });

    if (oldAttachmentToCleanup) {
      await cleanupOrphanTransactionFile(mosque.id, oldAttachmentToCleanup);
    }

    return { ok: true };
  });
export const voidTransactionFn = createServerFn({ method: "POST" })
  .validator(voidTransactionSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "transaction:void"
    );

    const reason = data.reason.trim();
    const db = getDb();
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(financialTransactions)
        .where(
          and(eq(financialTransactions.id, data.id), eq(financialTransactions.mosqueId, mosque.id))
        )
        .limit(1);
      if (!existing) {
        throw new Error("Transaksi tidak ditemukan.");
      }
      if (existing.status === "VOIDED") {
        throw new Error("Transaksi ini sudah dibatalkan (Void).");
      }

      await assertPeriodUnlocked(tx, mosque.id, existing.txDate);

      await tx
        .update(financialTransactions)
        .set({
          status: "VOIDED",
          voidReason: reason,
          voidedBy: user.id,
          voidedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(financialTransactions.id, existing.id),
            eq(financialTransactions.mosqueId, mosque.id)
          )
        );

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "FINANCIAL_TX_VOIDED",
        entityType: "FINANCIAL_TRANSACTION",
        entityId: existing.id,
        beforeData: { status: existing.status },
        afterData: { status: "VOIDED", voidReason: reason },
        reason,
      });
    });

    return { ok: true };
  });

export const verifyTransactionFn = createServerFn({ method: "POST" })
  .validator(verifyTransactionSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "transaction:verify"
    );

    const note = cleanOptionalText(data.note);
    const db = getDb();
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(financialTransactions)
        .where(
          and(eq(financialTransactions.id, data.id), eq(financialTransactions.mosqueId, mosque.id))
        )
        .limit(1);
      if (!existing) {
        throw new Error("Transaksi tidak ditemukan.");
      }
      if (existing.status === "VOIDED") {
        throw new Error("Transaksi yang sudah dibatalkan (Void) tidak dapat diverifikasi.");
      }

      await tx
        .update(financialTransactions)
        .set({
          verificationStatus: data.verificationStatus,
          verifiedBy: user.id,
          verifiedAt: new Date(),
          verificationNote: note,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(financialTransactions.id, existing.id),
            eq(financialTransactions.mosqueId, mosque.id)
          )
        );

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action:
          data.verificationStatus === "NEEDS_CLARIFICATION"
            ? "FINANCIAL_TX_NEEDS_CLARIFICATION"
            : "FINANCIAL_TX_VERIFIED",
        entityType: "FINANCIAL_TRANSACTION",
        entityId: existing.id,
        beforeData: {
          verificationStatus: existing.verificationStatus,
          verificationNote: existing.verificationNote,
        },
        afterData: {
          verificationStatus: data.verificationStatus,
          verificationNote: note,
        },
        reason: note,
      });
    });

    return { ok: true };
  });

export const listPeriodLocksFn = createServerFn({ method: "GET" })
  .validator(tenantTargetSchema.optional())
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member } = await requireMosqueAccess(
      headers,
      { slug: data?.slug },
      "period_lock:read"
    );
    const role = member.role as MosqueRole;
    const db = getDb();

    const locker = alias(users, "period_locker");
    const unlocker = alias(users, "period_unlocker");

    const locks: PeriodLockItem[] = await db
      .select({
        id: financialPeriodLocks.id,
        year: financialPeriodLocks.year,
        month: financialPeriodLocks.month,
        status: financialPeriodLocks.status,
        summarySnapshot: financialPeriodLocks.summarySnapshot,
        lockedByName: locker.name,
        lockedAt: financialPeriodLocks.lockedAt,
        unlockedByName: unlocker.name,
        unlockedAt: financialPeriodLocks.unlockedAt,
        unlockReason: financialPeriodLocks.unlockReason,
      })
      .from(financialPeriodLocks)
      .leftJoin(locker, eq(financialPeriodLocks.lockedBy, locker.id))
      .leftJoin(unlocker, eq(financialPeriodLocks.unlockedBy, unlocker.id))
      .where(eq(financialPeriodLocks.mosqueId, mosque.id))
      .orderBy(desc(financialPeriodLocks.year), desc(financialPeriodLocks.month));

    const postedRows = await db
      .select({
        txDate: financialTransactions.txDate,
        type: financialTransactions.type,
        amount: financialTransactions.amount,
        verificationStatus: financialTransactions.verificationStatus,
      })
      .from(financialTransactions)
      .where(
        and(
          eq(financialTransactions.mosqueId, mosque.id),
          eq(financialTransactions.status, "POSTED")
        )
      );

    const summaryMap = new Map<string, MonthVerificationSummary>();
    const ensureMonth = (year: number, month: number): MonthVerificationSummary => {
      const key = toYearMonthKey(year, month);
      let entry = summaryMap.get(key);
      if (!entry) {
        entry = {
          year,
          month,
          totalPosted: 0,
          verified: 0,
          unverified: 0,
          needsClarification: 0,
          monthlyIncome: 0,
          monthlyExpense: 0,
          lockStatus: "OPEN",
        };
        summaryMap.set(key, entry);
      }
      return entry;
    };

    const current = getCurrentJakartaYearMonth();
    let y = current.year;
    let m = current.month;
    for (let i = 0; i < 12; i++) {
      ensureMonth(y, m);
      m -= 1;
      if (m === 0) {
        m = 12;
        y -= 1;
      }
    }

    for (const lock of locks) {
      ensureMonth(lock.year, lock.month).lockStatus = lock.status;
    }

    for (const row of postedRows) {
      const { year, month } = extractYearMonth(row.txDate);
      const entry = ensureMonth(year, month);
      entry.totalPosted += 1;
      if (row.verificationStatus === "VERIFIED") entry.verified += 1;
      else if (row.verificationStatus === "NEEDS_CLARIFICATION") entry.needsClarification += 1;
      else entry.unverified += 1;

      if (row.type === "INCOME") entry.monthlyIncome += row.amount;
      else if (row.type === "EXPENSE") entry.monthlyExpense += row.amount;
    }

    const monthSummaries = Array.from(summaryMap.values()).sort(
      (a, b) => b.year - a.year || b.month - a.month
    );

    return {
      mosque: { id: mosque.id, name: mosque.name, slug: mosque.slug },
      role,
      canClose: hasPermission(role, "period_lock:close"),
      canUnlock: hasPermission(role, "period_lock:unlock"),
      locks,
      monthSummaries,
    };
  });

export const closeFinancialPeriodFn = createServerFn({ method: "POST" })
  .validator(closePeriodSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "period_lock:close"
    );

    if (isFutureMonth(data.year, data.month)) {
      throw new Error("Tidak dapat melakukan Tutup Buku untuk bulan yang belum berlangsung.");
    }

    const db = getDb();
    return db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(financialPeriodLocks)
        .where(
          and(
            eq(financialPeriodLocks.mosqueId, mosque.id),
            eq(financialPeriodLocks.year, data.year),
            eq(financialPeriodLocks.month, data.month)
          )
        )
        .limit(1);

      if (existing?.status === "LOCKED") {
        throw new Error(`Periode ${MONTH_LABELS[data.month]} ${data.year} sudah terkunci.`);
      }

      const { startDate, endDate } = getMonthDateBounds(data.year, data.month);
      const {
        accounts,
        funds: fundRows,
        accountBalances,
        fundBalances,
      } = await getBalancesForMosque(tx, mosque.id, endDate);

      const monthTxs = await tx
        .select({
          type: financialTransactions.type,
          amount: financialTransactions.amount,
          verificationStatus: financialTransactions.verificationStatus,
        })
        .from(financialTransactions)
        .where(
          and(
            eq(financialTransactions.mosqueId, mosque.id),
            eq(financialTransactions.status, "POSTED"),
            gte(financialTransactions.txDate, startDate),
            lte(financialTransactions.txDate, endDate)
          )
        );

      let monthlyIncome = 0;
      let monthlyExpense = 0;
      let verified = 0;
      let unverified = 0;
      let needsClarification = 0;

      for (const row of monthTxs) {
        if (row.type === "INCOME") monthlyIncome += row.amount;
        else if (row.type === "EXPENSE") monthlyExpense += row.amount;

        if (row.verificationStatus === "VERIFIED") verified += 1;
        else if (row.verificationStatus === "NEEDS_CLARIFICATION") needsClarification += 1;
        else unverified += 1;
      }

      const accountSnapshots = accounts.map((a) => ({
        id: a.id,
        name: a.name,
        accountType: a.accountType,
        balance: accountBalances.get(a.id) ?? 0,
      }));
      const totalBalance = accountSnapshots.reduce((sum, a) => sum + a.balance, 0);

      const summarySnapshot: PeriodLockSnapshot = {
        totalBalance,
        monthlyIncome,
        monthlyExpense,
        accounts: accountSnapshots,
        funds: fundRows.map((f) => ({
          id: f.id,
          name: f.name,
          restrictionType: f.restrictionType,
          balance: fundBalances.get(f.id) ?? 0,
        })),
        verification: {
          totalPosted: monthTxs.length,
          verified,
          unverified,
          needsClarification,
        },
      };

      const now = new Date();
      const [lockRow] = await tx
        .insert(financialPeriodLocks)
        .values({
          mosqueId: mosque.id,
          year: data.year,
          month: data.month,
          status: "LOCKED",
          summarySnapshot,
          lockedBy: user.id,
          lockedAt: now,
          unlockedBy: null,
          unlockedAt: null,
          unlockReason: null,
        })
        .onConflictDoUpdate({
          target: [
            financialPeriodLocks.mosqueId,
            financialPeriodLocks.year,
            financialPeriodLocks.month,
          ],
          set: {
            status: "LOCKED",
            summarySnapshot,
            lockedBy: user.id,
            lockedAt: now,
            unlockedBy: null,
            unlockedAt: null,
            unlockReason: null,
          },
        })
        .returning({ id: financialPeriodLocks.id });

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "FINANCIAL_PERIOD_LOCKED",
        entityType: "FINANCIAL_PERIOD_LOCK",
        entityId: lockRow!.id,
        afterData: {
          year: data.year,
          month: data.month,
          totalBalance: summarySnapshot.totalBalance,
          unverified: summarySnapshot.verification.unverified,
          needsClarification: summarySnapshot.verification.needsClarification,
        },
      });

      return { id: lockRow!.id, summarySnapshot };
    });
  });

export const unlockFinancialPeriodFn = createServerFn({ method: "POST" })
  .validator(unlockPeriodSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "period_lock:unlock"
    );

    const reason = data.reason.trim();
    const db = getDb();
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(financialPeriodLocks)
        .where(
          and(
            eq(financialPeriodLocks.mosqueId, mosque.id),
            eq(financialPeriodLocks.year, data.year),
            eq(financialPeriodLocks.month, data.month)
          )
        )
        .limit(1);

      if (!existing || existing.status !== "LOCKED") {
        throw new Error(`Periode ${MONTH_LABELS[data.month]} ${data.year} tidak sedang terkunci.`);
      }

      await tx
        .update(financialPeriodLocks)
        .set({
          status: "UNLOCKED",
          unlockedBy: user.id,
          unlockedAt: new Date(),
          unlockReason: reason,
        })
        .where(
          and(
            eq(financialPeriodLocks.id, existing.id),
            eq(financialPeriodLocks.mosqueId, mosque.id)
          )
        );

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "FINANCIAL_PERIOD_UNLOCKED",
        entityType: "FINANCIAL_PERIOD_LOCK",
        entityId: existing.id,
        beforeData: { status: existing.status },
        afterData: { status: "UNLOCKED", unlockReason: reason },
        reason,
      });
    });

    return { ok: true };
  });

const reportIsoDateSchema = z.iso.date("Format tanggal harus YYYY-MM-DD.");

const financeReportQuerySchema = tenantTargetSchema.extend({
  type: z.enum(["friday", "monthly", "annual", "isak35", "proker"]).optional(),
  fridayDate: reportIsoDateSchema.optional(),
  fromDate: reportIsoDateSchema.optional(),
  toDate: reportIsoDateSchema.optional(),
  year: z.number().int().min(2000).max(2100).optional(),
  month: z.number().int().min(1).max(12).optional(),
  boardPeriodId: z.uuid().nullable().optional(),
});

export const getFinanceReportDataFn = createServerFn({ method: "GET" })
  .validator(financeReportQuerySchema.optional())
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member } = await requireMosqueAccess(headers, { slug: data?.slug });
    const role = member.role as MosqueRole;

    const canReadFull = hasPermission(role, "finance_report:read");
    const canReadSummary = hasPermission(role, "finance_report:read_summary");
    const canReadOwnProgram = hasPermission(role, "finance_report:read_own_program");
    const canExport = hasPermission(role, "finance_report:export");

    if (!canReadFull && !canReadSummary && !canReadOwnProgram) {
      throw new HttpError(
        403,
        "INSUFFICIENT_PERMISSION",
        "Peran Anda tidak memiliki izin untuk melihat laporan keuangan."
      );
    }

    const allowedTypes: FinanceReportType[] = canReadFull
      ? ["friday", "monthly", "annual", "isak35", "proker"]
      : canReadSummary
        ? ["friday", "monthly", "annual", "isak35"]
        : ["proker"];

    const isSummaryOnly = !canReadFull && canReadSummary;
    const isDepartmentScoped = !canReadFull && canReadOwnProgram;
    const activeType: FinanceReportType =
      data?.type && allowedTypes.includes(data.type) ? data.type : allowedTypes[0]!;

    if (Boolean(data?.fromDate) !== Boolean(data?.toDate)) {
      throw new HttpError(
        400,
        "INVALID_RANGE",
        "Parameter fromDate dan toDate harus diisi bersamaan."
      );
    }
    if (data?.fromDate && data?.toDate && data.fromDate > data.toDate) {
      throw new HttpError(
        400,
        "INVALID_RANGE",
        "Tanggal mulai tidak boleh melebihi tanggal selesai."
      );
    }
    if (activeType === "isak35" && data?.month !== undefined && data?.year === undefined) {
      throw new HttpError(400, "INVALID_PARAMS", "Parameter bulan wajib disertai tahun.");
    }

    const db = getDb();
    const periods = await db
      .select({
        id: boardPeriods.id,
        name: boardPeriods.name,
        status: boardPeriods.status,
        startDate: boardPeriods.startDate,
        endDate: boardPeriods.endDate,
      })
      .from(boardPeriods)
      .where(eq(boardPeriods.mosqueId, mosque.id))
      .orderBy(desc(boardPeriods.startDate), asc(boardPeriods.name));

    const current = getCurrentJakartaYearMonth();
    let report: FinanceReportData;

    switch (activeType) {
      case "friday": {
        let fromDate: string;
        let toDate: string;
        let fridayDate: string | undefined;

        if (data?.fromDate && data?.toDate) {
          fromDate = data.fromDate;
          toDate = data.toDate;
          fridayDate = data.fridayDate;
        } else if (data?.fridayDate) {
          ({ fromDate, toDate, fridayDate } = getRangeForFriday(data.fridayDate));
        } else {
          ({ fromDate, toDate, fridayDate } = getDefaultFridayRange());
        }

        const fridayReport = await buildFridayReport(db, mosque.id, fromDate, toDate, fridayDate);
        report = isSummaryOnly ? { ...fridayReport, transactions: [] } : fridayReport;
        break;
      }
      case "monthly": {
        const year = data?.year ?? current.year;
        const month = data?.month ?? current.month;
        report = await buildPeriodicReport(db, mosque.id, "monthly", year, month);
        break;
      }
      case "annual": {
        const year = data?.year ?? current.year;
        report = await buildPeriodicReport(db, mosque.id, "annual", year);
        break;
      }
      case "isak35": {
        let fromDate: string;
        let toDate: string;

        if (data?.fromDate && data?.toDate) {
          fromDate = data.fromDate;
          toDate = data.toDate;
        } else {
          ({ fromDate, toDate } = getYearRange(data?.year ?? current.year));
        }

        report = await buildFundSummaryReport(db, mosque.id, fromDate, toDate);
        break;
      }
      case "proker": {
        const boardPeriodId = data?.boardPeriodId ?? null;
        if (isDepartmentScoped && !member.departmentId) {
          const periodLabel = boardPeriodId
            ? (periods.find((p) => p.id === boardPeriodId)?.name ?? "Periode Tidak Ditemukan")
            : "Semua Periode Kepengurusan";
          report = {
            reportType: "proker",
            boardPeriodId,
            periodLabel,
            totalBudget: 0,
            totalRealizedExpense: 0,
            totalLinkedIncome: 0,
            rows: [],
          };
        } else {
          report = await buildProkerRealizationReport(db, mosque.id, {
            boardPeriodId,
            departmentId: isDepartmentScoped ? member.departmentId : null,
          });
        }
        break;
      }
    }

    return {
      mosque: {
        id: mosque.id,
        name: mosque.name,
        slug: mosque.slug,
      },
      role,
      allowedTypes,
      activeType,
      canExport,
      isSummaryOnly,
      isDepartmentScoped,
      periods,
      report,
    };
  });
