import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { files, mosques, users } from "./core";

export const boardPeriodStatusEnum = pgEnum("board_period_status", ["DRAFT", "ACTIVE", "ARCHIVED"]);

export const legalDocumentCategoryEnum = pgEnum("legal_document_category", [
  "SK_DKM",
  "AKTA_WAKAF",
  "SERTIFIKAT_TANAH",
  "IMB_PBG",
  "NPWP",
  "AD_ART",
  "REKENING_RESMI",
  "LAINNYA",
]);

export const workProgramStatusEnum = pgEnum("work_program_status", [
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
]);

export type BoardPeriodStatus = (typeof boardPeriodStatusEnum.enumValues)[number];
export type LegalDocumentCategory = (typeof legalDocumentCategoryEnum.enumValues)[number];
export type WorkProgramStatus = (typeof workProgramStatusEnum.enumValues)[number];

export const departments = pgTable(
  "departments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mosqueId: uuid("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code"),
    description: text("description"),
    tupoksi: text("tupoksi"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("departments_mosque_name_uq").on(table.mosqueId, table.name)]
);

export const legalDocuments = pgTable(
  "legal_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mosqueId: uuid("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    category: legalDocumentCategoryEnum("category").notNull(),
    title: text("title").notNull(),
    documentNumber: text("document_number"),
    issuer: text("issuer"),
    issuedAt: date("issued_at", { mode: "string" }),
    expiresAt: date("expires_at", { mode: "string" }),
    fileId: uuid("file_id").references(() => files.id, { onDelete: "set null" }),
    notes: text("notes"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("legal_documents_mosque_expires_idx").on(table.mosqueId, table.expiresAt)]
);

export const boardPeriods = pgTable(
  "board_periods",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mosqueId: uuid("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    status: boardPeriodStatusEnum("status").notNull().default("DRAFT"),
    decreeDocumentId: uuid("decree_document_id").references(() => legalDocuments.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("board_periods_mosque_active_uq")
      .on(table.mosqueId)
      .where(sql`${table.status} = 'ACTIVE'`),
    index("board_periods_mosque_idx").on(table.mosqueId),
  ]
);

export const committeePositions = pgTable(
  "committee_positions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mosqueId: uuid("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    boardPeriodId: uuid("board_period_id")
      .notNull()
      .references(() => boardPeriods.id, { onDelete: "cascade" }),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    fullName: text("full_name").notNull(),
    positionTitle: text("position_title").notNull(),
    phone: text("phone"),
    isPublic: boolean("is_public").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("committee_positions_mosque_period_idx").on(table.mosqueId, table.boardPeriodId),
  ]
);

export const workPrograms = pgTable(
  "work_programs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mosqueId: uuid("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    boardPeriodId: uuid("board_period_id")
      .notNull()
      .references(() => boardPeriods.id, { onDelete: "cascade" }),
    departmentId: uuid("department_id")
      .notNull()
      .references(() => departments.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    description: text("description"),
    targetOutput: text("target_output"),
    startDate: date("start_date", { mode: "string" }),
    endDate: date("end_date", { mode: "string" }),
    budgetAmount: bigint("budget_amount", { mode: "number" }).notNull().default(0),
    progressPct: smallint("progress_pct").notNull().default(0),
    status: workProgramStatusEnum("status").notNull().default("DRAFT"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    revisionNote: text("revision_note"),
    isPublic: boolean("is_public").notNull().default(true),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("work_programs_mosque_period_status_idx").on(
      table.mosqueId,
      table.boardPeriodId,
      table.status
    ),
    index("work_programs_mosque_dept_idx").on(table.mosqueId, table.departmentId),
  ]
);

export const workProgramBudgetItems = pgTable(
  "work_program_budget_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mosqueId: uuid("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    workProgramId: uuid("work_program_id")
      .notNull()
      .references(() => workPrograms.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    quantity: integer("quantity").notNull().default(1),
    unit: text("unit").notNull().default("unit"),
    unitPrice: bigint("unit_price", { mode: "number" }).notNull().default(0),
    totalPrice: bigint("total_price", { mode: "number" }).notNull().default(0),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("work_program_budget_items_program_idx").on(table.workProgramId)]
);
