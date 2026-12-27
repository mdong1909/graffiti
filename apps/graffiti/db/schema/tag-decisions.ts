import { sql } from "drizzle-orm";
import { boolean, check, index, integer, pgTable, primaryKey, text } from "drizzle-orm/pg-core";

import { estates } from "./estates";
import { categories } from "./files";
import { estateMaps, mapPins } from "./maps";
import { tenders } from "./tenders";

// Only explicit choices live here. Inherited tags follow the current source, even after a relink.
export const tagDecisions = pgTable(
  "TagDecision",
  {
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade" }),
    kind: text().$type<"Tenders" | "Map">().notNull(),
    recordId: text().notNull(),
    categoryId: text()
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    applied: boolean().notNull(),
    tenderId: text().references(() => tenders.id, { onDelete: "cascade" }),

    pinId: text().references(() => mapPins.id, { onDelete: "cascade" }),
    mapId: text().references(() => estateMaps.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.estateId, t.kind, t.recordId, t.categoryId] }),
    index("TagDecision_categoryId_idx").on(t.categoryId),
    check(
      "TagDecision_target_check",
      sql`num_nonnulls(${t.tenderId},${t.pinId},${t.mapId})=1 and case ${t.kind} when 'Tenders' then ${t.tenderId} is not distinct from ${t.recordId} when 'Map' then ${t.pinId} is not distinct from ${t.recordId} or ${t.mapId} is not null else false end`,
    ),
  ],
);
