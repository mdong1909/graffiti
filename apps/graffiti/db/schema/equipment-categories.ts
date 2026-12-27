import { index, pgTable, primaryKey, text } from "drizzle-orm/pg-core";

import { equipment } from "./equipment";
import { categories } from "./files";

/** What a tile is part of, from the estate's own list. */
export const equipmentCategories = pgTable(
  "EquipmentCategory",
  {
    equipmentId: text()
      .notNull()
      .references(() => equipment.id, { onDelete: "cascade", onUpdate: "cascade" }),
    categoryId: text()
      .notNull()
      .references(() => categories.id, { onDelete: "cascade", onUpdate: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.equipmentId, t.categoryId] }),
    index("EquipmentCategory_categoryId_idx").on(t.categoryId),
  ],
);
