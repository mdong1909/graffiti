import type { Drawing, MarkerKind } from "@graffiti/shared/estate-map/map-file.ts";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import {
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
import { teams } from "./teams";

/** The plan of an estate, as it was imported. It's one document, since it's only read and replaced whole. */
export const estateMaps = pgTable(
  "EstateMap",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("estate_map")),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
    drawing: jsonb().$type<Drawing>().notNull(),
    // Who last imported it.
    importedById: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    importedAt: timestamp({ precision: 3, mode: "date" }).notNull(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("EstateMap_teamId_key").on(t.teamId)],
);

/** A note or camera someone put on the map. Floors and places are known by their ids in the drawing. */
export const mapPins = pgTable(
  "MapPin",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("map_pin")),
    mapId: text()
      .notNull()
      .references(() => estateMaps.id, { onDelete: "cascade", onUpdate: "cascade" }),
    kind: text().$type<Exclude<MarkerKind, "equipment">>().notNull(),
    name: text(),
    note: text(),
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
  (t) => [index("MapPin_mapId_idx").on(t.mapId)],
);
