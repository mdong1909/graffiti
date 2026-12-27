import type { SearchPickKind } from "@graffiti/shared/search/log.ts";
import { index, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

import { estates } from "./estates";

/**
 * What people looked for in the header's search, to see what it fails to find. It never says who searched, since a
 * query can name someone. A daily job deletes rows after 90 days.
 */
export const searchLogs = pgTable(
  "SearchLog",
  {
    id: serial().primaryKey(),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    query: text().notNull(),
    resultCount: integer().notNull(),
    // What was opened from the results. Null when nothing was.
    pickedKind: text().$type<SearchPickKind>(),
    // A record's id, a page's address or a theme's id. Not a foreign key: the row outlives a deleted record.
    pickedId: text(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [index("SearchLog_createdAt_idx").on(t.createdAt)],
);
