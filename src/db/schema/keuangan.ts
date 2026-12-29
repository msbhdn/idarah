import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { files, mosques, users } from "./core";
import { workPrograms } from "./kelembagaan";

export const fundRestrictionEnum = pgEnum("fund_restriction_type", ["UNRESTRICTED", "RESTRICTED"]);

export const txCategoryTypeEnum = pgEnum("tx_category_type", ["INCOME", "EXPENSE"]);

export const financialAccountTypeEnum = pgEnum("financial_account_type", [
  "CASH",
  "BANK",
  "EWALLET",
]);

export const financialTxTypeEnum = pgEnum("financial_tx_type", ["INCOME", "EXPENSE", "TRANSFER"]);

export const financialTxStatusEnum = pgEnum("financial_tx_status", ["POSTED", "VOIDED"]);

export const verificationStatusEnum = pgEnum("verification_status", [
  "UNVERIFIED",
  "VERIFIED",
  "NEEDS_CLARIFICATION",
]);

export const periodLockStatusEnum = pgEnum("period_lock_status", ["LOCKED", "UNLOCKED"]);

export type FundRestrictionType = (typeof fundRestrictionEnum.enumValues)[number];
export type TxCategoryType = (typeof txCategoryTypeEnum.enumValues)[number];
export type FinancialAccountType = (typeof financialAccountTypeEnum.enumValues)[number];
export type FinancialTxType = (typeof financialTxTypeEnum.enumValues)[number];
export type FinancialTxStatus = (typeof financialTxStatusEnum.enumValues)[number];
export type VerificationStatus = (typeof verificationStatusEnum.enumValues)[number];
export type PeriodLockStatus = (typeof periodLockStatusEnum.enumValues)[number];

export interface PeriodLockSnapshot {
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpense: number;
  accounts: Array<{
    id: string;
    name: string;
    accountType: FinancialAccountType;
    balance: number;
  }>;
  funds: Array<{
    id: string;
    name: string;
    restrictionType: FundRestrictionType;
    balance: number;
  }>;
  verification: {
    totalPosted: number;
    verified: number;
    unverified: number;
    needsClarification: number;
  };
}

export const funds = pgTable(
  "funds",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mosqueId: uuid("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    restrictionType: fundRestrictionEnum("restriction_type").notNull(),
    description: text("description"),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [uniqueIndex("funds_mosque_name_uq").on(table.mosqueId, table.name)]
);

export const transactionCategories = pgTable(
  "transaction_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mosqueId: uuid("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    type: txCategoryTypeEnum("type").notNull(),
    name: text("name").notNull(),
    isDefault: boolean("is_default").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [
    uniqueIndex("tx_categories_mosque_type_name_uq").on(table.mosqueId, table.type, table.name),
  ]
);

export const financialAccounts = pgTable(
  "financial_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mosqueId: uuid("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    accountType: financialAccountTypeEnum("account_type").notNull(),
    accountNumber: text("account_number"),
    accountHolder: text("account_holder"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("financial_accounts_mosque_name_uq").on(table.mosqueId, table.name)]
);

export const financialTxSequences = pgTable(
  "financial_tx_sequences",
  {
    mosqueId: uuid("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    lastSeq: integer("last_seq").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.mosqueId, table.year] })]
);

export const financialTransactions = pgTable(
  "financial_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mosqueId: uuid("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    txNumber: text("tx_number").notNull(),
    type: financialTxTypeEnum("type").notNull(),
    txDate: date("tx_date").notNull(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => financialAccounts.id, { onDelete: "restrict" }),
    destinationAccountId: uuid("destination_account_id").references(() => financialAccounts.id, {
      onDelete: "restrict",
    }),
    fundId: uuid("fund_id")
      .notNull()
      .references(() => funds.id, { onDelete: "restrict" }),
    destinationFundId: uuid("destination_fund_id").references(() => funds.id, {
      onDelete: "restrict",
    }),
    categoryId: uuid("category_id").references(() => transactionCategories.id, {
      onDelete: "restrict",
    }),
    amount: bigint("amount", { mode: "number" }).notNull(),
    description: text("description").notNull(),
    workProgramId: uuid("work_program_id").references(() => workPrograms.id, {
      onDelete: "set null",
    }),
    counterpartyName: text("counterparty_name"),
    attachmentFileId: uuid("attachment_file_id").references(() => files.id, {
      onDelete: "set null",
    }),
    status: financialTxStatusEnum("status").notNull().default("POSTED"),
    voidReason: text("void_reason"),
    voidedBy: uuid("voided_by").references(() => users.id, { onDelete: "set null" }),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    verificationStatus: verificationStatusEnum("verification_status")
      .notNull()
      .default("UNVERIFIED"),
    verifiedBy: uuid("verified_by").references(() => users.id, { onDelete: "set null" }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verificationNote: text("verification_note"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("financial_tx_amount_positive", sql`${table.amount} > 0`),
    uniqueIndex("financial_tx_mosque_number_uq").on(table.mosqueId, table.txNumber),
    index("financial_tx_mosque_date_idx").on(table.mosqueId, table.txDate),
    index("financial_tx_mosque_fund_status_idx").on(table.mosqueId, table.fundId, table.status),
    index("financial_tx_mosque_dest_fund_status_idx").on(
      table.mosqueId,
      table.destinationFundId,
      table.status
    ),
    index("financial_tx_mosque_account_status_idx").on(
      table.mosqueId,
      table.accountId,
      table.status
    ),
    index("financial_tx_mosque_dest_account_status_idx").on(
      table.mosqueId,
      table.destinationAccountId,
      table.status
    ),
    index("financial_tx_mosque_program_idx").on(table.mosqueId, table.workProgramId),
    index("financial_tx_mosque_verification_idx").on(table.mosqueId, table.verificationStatus),
  ]
);

export const financialPeriodLocks = pgTable(
  "financial_period_locks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mosqueId: uuid("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    month: integer("month").notNull(),
    status: periodLockStatusEnum("status").notNull().default("LOCKED"),
    summarySnapshot: jsonb("summary_snapshot").$type<PeriodLockSnapshot>().notNull(),
    lockedBy: uuid("locked_by").references(() => users.id, { onDelete: "set null" }),
    lockedAt: timestamp("locked_at", { withTimezone: true }).notNull().defaultNow(),
    unlockedBy: uuid("unlocked_by").references(() => users.id, { onDelete: "set null" }),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }),
    unlockReason: text("unlock_reason"),
  },
  (table) => [
    uniqueIndex("financial_period_locks_mosque_ym_uq").on(table.mosqueId, table.year, table.month),
    check("financial_period_locks_month_range", sql`${table.month} >= 1 AND ${table.month} <= 12`),
  ]
);
