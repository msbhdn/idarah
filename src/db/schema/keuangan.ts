import {
  boolean,
  pgEnum,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { mosques } from "./core";

export const fundRestrictionEnum = pgEnum("fund_restriction_type", [
  "UNRESTRICTED",
  "RESTRICTED",
]);

export const txCategoryTypeEnum = pgEnum("tx_category_type", [
  "INCOME",
  "EXPENSE",
]);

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
    uniqueIndex("tx_categories_mosque_type_name_uq").on(
      table.mosqueId,
      table.type,
      table.name
    ),
  ]
);
