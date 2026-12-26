import { index, pgTable, primaryKey, text } from "drizzle-orm/pg-core";

import { categories } from "./files";
import { vendors } from "./vendors";

/** The kind of work a vendor does, from the estate's own list. */
export const vendorCategories = pgTable(
  "VendorCategory",
  {
    vendorId: text()
      .notNull()
      .references(() => vendors.id, { onDelete: "cascade", onUpdate: "cascade" }),
    categoryId: text()
      .notNull()
      .references(() => categories.id, { onDelete: "cascade", onUpdate: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.vendorId, t.categoryId] }),
    index("VendorCategory_categoryId_idx").on(t.categoryId),
  ],
);
