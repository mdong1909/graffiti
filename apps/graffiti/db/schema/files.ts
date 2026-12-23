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
import { filedValueSetByEnum, suggestionStatusEnum } from "./enums";
import { teams } from "./teams";

export const workAreas = pgTable(
  "WorkArea",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("work_area")),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
    name: text().notNull(),
    status: suggestionStatusEnum().notNull(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("WorkArea_teamId_name_key").on(t.teamId, sql`lower(${t.name})`)],
);

export const vendors = pgTable(
  "Vendor",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("vendor")),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
    name: text().notNull(),
    status: suggestionStatusEnum().notNull(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("Vendor_teamId_name_key").on(t.teamId, sql`lower(${t.name})`)],
);

export const filedDocuments = pgTable(
  "FiledDocument",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("filed_document")),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // The tool it came from and that tool's id for it. Not a foreign key, so it outlives the original.
    sourceTool: text().notNull(),
    sourceId: text().notNull(),
    name: text().notNull(),
    description: text().notNull().default(""),
    descriptionSetBy: filedValueSetByEnum(),
    // Null until it is known.
    vendorId: text().references(() => vendors.id, { onUpdate: "cascade" }),
    vendorSetBy: filedValueSetByEnum(),
    areaId: text().references(() => workAreas.id, { onUpdate: "cascade" }),
    areaSetBy: filedValueSetByEnum(),
    signedAt: timestamp({ precision: 3, mode: "date" }).notNull(),
    startsOn: date({ mode: "string" }),
    // The last day it covers. Null when the contract runs until someone ends it.
    endsOn: date({ mode: "string" }),
    datesSetBy: filedValueSetByEnum(),
    datesConfirmedAt: timestamp({ precision: 3, mode: "date" }),
    datesConfirmedById: integer().references(() => users.id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }),
    endedAt: timestamp({ precision: 3, mode: "date" }),
    endedById: integer().references(() => users.id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
  },
  (t) => [
    unique("FiledDocument_sourceTool_sourceId_key").on(t.sourceTool, t.sourceId),
    index("FiledDocument_teamId_signedAt_idx").on(t.teamId, t.signedAt),
    index("FiledDocument_vendorId_idx").on(t.vendorId),
    index("FiledDocument_areaId_idx").on(t.areaId),
    check("FiledDocument_dates_check", sql`${t.endsOn} >= ${t.startsOn}`),
    check(
      "FiledDocument_datesConfirmed_check",
      sql`(${t.datesConfirmedAt} IS NULL) = (${t.datesConfirmedById} IS NULL)`,
    ),
    check("FiledDocument_ended_check", sql`(${t.endedAt} IS NULL) = (${t.endedById} IS NULL)`),
  ],
);

export const filedDocumentFiles = pgTable(
  "FiledDocumentFile",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("filed_document_file")),
    filedDocumentId: text()
      .notNull()
      .references(() => filedDocuments.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // The R2 object key of the document's own copy.
    storageKey: text().notNull().unique(),
    title: text().notNull(),
    order: integer().notNull(),
    // How many pages come before the certificate and history that sealing adds.
    contentPageCount: integer().notNull(),
  },
  (t) => [index("FiledDocumentFile_filedDocumentId_idx").on(t.filedDocumentId)],
);
