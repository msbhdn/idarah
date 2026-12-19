import { pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { mosques } from "./core";

export const congregantTags = pgTable(
  "congregant_tags",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mosqueId: uuid("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    color: text("color").notNull().default("#0f766e"),
  },
  (table) => [
    uniqueIndex("congregant_tags_mosque_name_uq").on(
      table.mosqueId,
      table.name
    ),
  ]
);
