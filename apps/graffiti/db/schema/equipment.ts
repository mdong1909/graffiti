import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { users } from "./auth-tables";
import { estates } from "./estates";
import { files } from "./files";
import { vendors } from "./vendors";

/** One tile: a single thing the estate looks after, or several of the same. It's retired, never deleted. */
export const equipment = pgTable(
  "Equipment",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("equipment")),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    name: text().notNull(),
    // A name in `EQUIPMENT_ICONS`.
    icon: text().notNull(),
    location: text().notNull(),
    vendorId: text().references(() => vendors.id, { onUpdate: "cascade" }),
    model: text().notNull(),
    notes: text().notNull(),
    // Null when it has items, which say how many there are.
    count: integer(),
    retiredAt: timestamp({ precision: 3, mode: "date" }),
    retiredById: integer().references(() => users.id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }),
    createdById: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: "date" })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("Equipment_estateId_idx").on(t.estateId),
    index("Equipment_vendorId_idx").on(t.vendorId),
    check("Equipment_count_check", sql`${t.count} > 0`),
    check("Equipment_retired_check", sql`(${t.retiredAt} IS NULL) = (${t.retiredById} IS NULL)`),
  ],
);

/** One that is told apart. It's a place: what is in it can be replaced. A single thing has one, which isn't shown. */
export const equipmentItems = pgTable(
  "EquipmentItem",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("equipment_item")),
    equipmentId: text()
      .notNull()
      .references(() => equipment.id, { onDelete: "cascade", onUpdate: "cascade" }),
    name: text().notNull(),
    location: text().notNull(),
    retiredAt: timestamp({ precision: 3, mode: "date" }),
    retiredById: integer().references(() => users.id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    index("EquipmentItem_equipmentId_idx").on(t.equipmentId),
    check(
      "EquipmentItem_retired_check",
      sql`(${t.retiredAt} IS NULL) = (${t.retiredById} IS NULL)`,
    ),
  ],
);

/** What is or was in an item's place. */
export const equipmentUnits = pgTable(
  "EquipmentUnit",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("equipment_unit")),
    itemId: text()
      .notNull()
      .references(() => equipmentItems.id, { onDelete: "cascade", onUpdate: "cascade" }),
    serialNumber: text().notNull(),
    // Null when nobody said.
    installedOn: date({ mode: "string" }),
    // Null for the one that's there now.
    replacedOn: date({ mode: "string" }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    index("EquipmentUnit_itemId_idx").on(t.itemId),
    uniqueIndex("EquipmentUnit_itemId_current_key")
      .on(t.itemId)
      .where(sql`${t.replacedOn} IS NULL`),
    check("EquipmentUnit_days_check", sql`${t.replacedOn} >= ${t.installedOn}`),
  ],
);

/** A file about a tile, or about one of its items, or only about what was there then. */
export const equipmentFiles = pgTable(
  "EquipmentFile",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("equipment_file")),
    equipmentId: text()
      .notNull()
      .references(() => equipment.id, { onDelete: "cascade", onUpdate: "cascade" }),
    itemId: text().references(() => equipmentItems.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
    unitId: text().references(() => equipmentUnits.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
    // Emptying the trash takes the link with the file.
    fileId: text()
      .notNull()
      .references(() => files.id, { onDelete: "cascade", onUpdate: "cascade" }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    unique("EquipmentFile_link_key")
      .on(t.equipmentId, t.itemId, t.unitId, t.fileId)
      .nullsNotDistinct(),
    index("EquipmentFile_itemId_idx").on(t.itemId),
    index("EquipmentFile_unitId_idx").on(t.unitId),
    index("EquipmentFile_fileId_idx").on(t.fileId),
    check("EquipmentFile_unit_check", sql`${t.unitId} IS NULL OR ${t.itemId} IS NOT NULL`),
  ],
);
