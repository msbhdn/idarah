import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { departments } from "./kelembagaan";

export const mosqueRoleEnum = pgEnum("mosque_role", [
  "ADMIN_KETUA",
  "SEKRETARIS",
  "BENDAHARA",
  "KOORDINATOR_BIDANG",
  "PENGAWAS",
]);

export const fileVisibilityEnum = pgEnum("file_visibility", ["PRIVATE", "PUBLIC"]);

export const pendingRegistrationKindEnum = pgEnum("pending_registration_kind", [
  "SAAS_REGISTER",
  "INVITE_ACCEPT",
  "DIRECT_CREATE",
]);

export type MosqueRole = (typeof mosqueRoleEnum.enumValues)[number];
export type FileVisibility = (typeof fileVisibilityEnum.enumValues)[number];
export type PendingRegistrationKind = (typeof pendingRegistrationKindEnum.enumValues)[number];

export interface PendingSaasRegisterPayload {
  mosqueName: string;
  slug: string;
  mosqueAddress: string | null;
  termsAcceptedAt: string;
}

export interface PendingInviteAcceptPayload {
  invitationId: string;
  mosqueId: string;
  mosqueName: string;
  role: MosqueRole;
}

export interface PendingDirectCreatePayload {
  mosqueId: string;
  mosqueName: string;
  role: MosqueRole;
  departmentId: string | null;
  departmentName: string | null;
  createdBy: string;
}

export type PendingRegistrationPayload =
  | PendingSaasRegisterPayload
  | PendingInviteAcceptPayload
  | PendingDirectCreatePayload;

export interface PublicSettings {
  show_fund_balances: boolean;
  show_recent_transactions: boolean;
  anonymize_donors: boolean;
  show_verification_badge: boolean;
  show_program_budget: boolean;
}

export interface LetterheadConfig {
  tagline?: string;
  city?: string;
  postal_code?: string;
}

export const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  show_fund_balances: true,
  show_recent_transactions: false,
  anonymize_donors: true,
  show_verification_badge: true,
  show_program_budget: false,
};

/** Menggabungkan pengaturan publik tersimpan dengan nilai bawaan agar kompatibel mundur. */
export function normalizePublicSettings(raw?: Partial<PublicSettings> | null): PublicSettings {
  return {
    ...DEFAULT_PUBLIC_SETTINGS,
    ...(raw ?? {}),
  };
}

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_token_idx").on(table.token),
  ]
);

export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("accounts_user_id_idx").on(table.userId)]
);

export const verifications = pgTable("verifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const mosques = pgTable("mosques", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  address: text("address"),
  phone: text("phone"),
  email: text("email"),
  logoFileId: uuid("logo_file_id").references((): AnyPgColumn => files.id, {
    onDelete: "set null",
  }),
  letterheadConfig: jsonb("letterhead_config").$type<LetterheadConfig>().notNull().default({}),
  correspondenceFormat: text("correspondence_format")
    .notNull()
    .default("{SEQ}/DKM-{CODE}/{CLASS}/{ROMAN_MONTH}/{YEAR}"),
  publicSettings: jsonb("public_settings")
    .$type<PublicSettings>()
    .notNull()
    .default(DEFAULT_PUBLIC_SETTINGS),
  isActive: boolean("is_active").notNull().default(true),
  termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const files = pgTable(
  "files",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mosqueId: uuid("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    storageDriver: text("storage_driver").notNull(),
    storageKey: text("storage_key").notNull(),
    originalName: text("original_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    visibility: fileVisibilityEnum("visibility").notNull().default("PRIVATE"),
    uploadedBy: uuid("uploaded_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("files_mosque_visibility_idx").on(table.mosqueId, table.visibility)]
);

export const mosqueMembers = pgTable(
  "mosque_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mosqueId: uuid("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: mosqueRoleEnum("role").notNull(),
    departmentId: uuid("department_id").references((): AnyPgColumn => departments.id, {
      onDelete: "set null",
    }),
    isActive: boolean("is_active").notNull().default(true),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("mosque_members_mosque_user_uq").on(table.mosqueId, table.userId),
    index("mosque_members_mosque_role_idx").on(table.mosqueId, table.role),
  ]
);

export const mosqueInvitations = pgTable(
  "mosque_invitations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mosqueId: uuid("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    role: mosqueRoleEnum("role").notNull(),
    departmentId: uuid("department_id").references((): AnyPgColumn => departments.id, {
      onDelete: "set null",
    }),
    email: text("email"),
    invitedBy: uuid("invited_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    usedBy: uuid("used_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("mosque_invitations_mosque_expires_idx").on(table.mosqueId, table.expiresAt)]
);

export const supportComments = pgTable(
  "support_comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    authorName: text("author_name").notNull(),
    authorEmail: text("author_email"),
    body: text("body").notNull(),
    isVisible: boolean("is_visible").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("support_comments_visible_created_idx").on(table.isVisible, table.createdAt)]
);

export const pendingRegistrations = pgTable(
  "pending_registrations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    kind: pendingRegistrationKindEnum("kind").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    email: text("email").notNull().unique(),
    name: text("name").notNull(),
    passwordHash: text("password_hash"),
    payload: jsonb("payload").$type<PendingRegistrationPayload>().notNull(),
    resendCount: integer("resend_count").notNull().default(0),
    lastSentAt: timestamp("last_sent_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("pending_registrations_expires_at_idx").on(table.expiresAt)]
);

export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull().default(1),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("rate_limits_reset_at_idx").on(table.resetAt)]
);

export const userAvatars = pgTable(
  "user_avatars",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    storageDriver: text("storage_driver").notNull(),
    storageKey: text("storage_key").notNull(),
    originalName: text("original_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("user_avatars_user_id_idx").on(table.userId)]
);

export const pendingEmailChanges = pgTable(
  "pending_email_changes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    newEmail: text("new_email").notNull(),
    resendCount: integer("resend_count").notNull().default(0),
    lastSentAt: timestamp("last_sent_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("pending_email_changes_expires_at_idx").on(table.expiresAt),
    index("pending_email_changes_new_email_idx").on(table.newEmail),
  ]
);
