import type { Drawing, MarkerKind } from "@graffiti/shared/estate-map/map-file.ts";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { sql } from "drizzle-orm";
import {
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { users } from "./auth-tables";
import { equipment, equipmentItems } from "./equipment";
import { estates } from "./estates";

/** The plan of an estate, as it was imported. It's one document, since it's only read and replaced whole. */
export const estateMaps = pgTable(
  "EstateMap",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("estate_map")),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    drawing: jsonb().$type<Drawing>().notNull(),
    // Who last imported it.
    importedById: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    importedAt: timestamp({ precision: 3, mode: "date" }).notNull(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("EstateMap_estateId_key").on(t.estateId)],
);

/** A note, camera or piece of equipment someone put on the map. Floors and places are known by their ids in the drawing. */
export const mapPins = pgTable(
  "MapPin",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("map_pin")),
    mapId: text()
      .notNull()
      .references(() => estateMaps.id, { onDelete: "cascade", onUpdate: "cascade" }),
    kind: text().$type<MarkerKind>().notNull(),
    name: text(),
    note: text(),
    // Equipment has one of these: an item, or all of a tile whose things aren't told apart.
    equipmentId: text().references(() => equipment.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
    equipmentItemId: text().references(() => equipmentItems.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
    floorId: text().notNull(),
    x: doublePrecision().notNull(),
    y: doublePrecision().notNull(),
    placeId: text(),
    level: integer(),
    facing: doublePrecision(),
    createdById: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    updatedById: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: "date" })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("MapPin_mapId_idx").on(t.mapId),
    // An estate has one map, so each is on it once.
    uniqueIndex("MapPin_equipmentId_key").on(t.equipmentId),
    uniqueIndex("MapPin_equipmentItemId_key").on(t.equipmentItemId),
    check(
      "MapPin_equipment_check",
      sql`num_nonnulls(${t.equipmentId}, ${t.equipmentItemId}) = CASE WHEN ${t.kind} = 'equipment' THEN 1 ELSE 0 END`,
    ),
  ],
);
