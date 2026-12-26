import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { users } from "./auth-tables";
import {
  fileCategoryStatusEnum,
  filedValueSetByEnum,
  fileVersionKindEnum,
  suggestionStatusEnum,
} from "./enums";
import { teams } from "./teams";
import { tenderBids } from "./tenders";

/** What a file can be about, "Finance" or "Lifts". The estate's admins and agents keep the list. */
export const categories = pgTable(
  "Category",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("category")),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
    name: text().notNull(),
    // Which files belong in it, in a sentence or two.
    description: text().notNull(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("Category_teamId_name_key").on(t.teamId, sql`lower(${t.name})`)],
);

/** What categories were before. Nothing reads it: it stays until its table, and the area columns of `files`, are dropped. */
export const workAreas = pgTable(
  "WorkArea",
  {
    id: text().primaryKey(),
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

/** One file of the estate, from its upload. What it holds is in its versions. */
export const files = pgTable(
  "File",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("file")),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
    uploadedById: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    // The vendor's bid it is, whose object is encrypted and stays shut until the tender closes. Null for any other file.
    bidId: text().references(() => tenderBids.id, { onDelete: "cascade", onUpdate: "cascade" }),
    contentType: text().notNull(),
    name: text().notNull(),
    description: text().notNull().default(""),
    descriptionSetBy: filedValueSetByEnum(),
    // Null until it is known.
    vendorId: text().references(() => vendors.id, { onUpdate: "cascade" }),
    vendorSetBy: filedValueSetByEnum(),
    areaId: text().references(() => workAreas.id, { onUpdate: "cascade" }),
    areaSetBy: filedValueSetByEnum(),
    // When the AI last answered which categories its newest upload is in. Null when it hasn't, or couldn't.
    categoriesCheckedAt: timestamp({ precision: 3, mode: "date" }),
    // When the last person signed it here. Null for a file that wasn't.
    signedAt: timestamp({ precision: 3, mode: "date" }),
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
    // When it went to the trash, which a daily job empties. Null for a file that isn't there.
    deletedAt: timestamp({ precision: 3, mode: "date" }),
    deletedById: integer().references(() => users.id, {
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
    index("File_teamId_createdAt_idx").on(t.teamId, t.createdAt),
    uniqueIndex("File_bidId_key").on(t.bidId),
    index("File_vendorId_idx").on(t.vendorId),
    index("File_areaId_idx").on(t.areaId),
    index("File_deletedAt_idx").on(t.deletedAt),
    check("File_dates_check", sql`${t.endsOn} >= ${t.startsOn}`),
    check(
      "File_datesConfirmed_check",
      sql`(${t.datesConfirmedAt} IS NULL) = (${t.datesConfirmedById} IS NULL)`,
    ),
    check("File_ended_check", sql`(${t.endedAt} IS NULL) = (${t.endedById} IS NULL)`),
    check("File_deleted_check", sql`(${t.deletedAt} IS NULL) = (${t.deletedById} IS NULL)`),
    check("File_signedStays_check", sql`${t.deletedAt} IS NULL OR ${t.signedAt} IS NULL`),
  ],
);

/** What was decided about one category for one file. No row means nobody has said. */
export const fileCategories = pgTable(
  "FileCategory",
  {
    fileId: text()
      .notNull()
      .references(() => files.id, { onDelete: "cascade", onUpdate: "cascade" }),
    categoryId: text()
      .notNull()
      .references(() => categories.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // One a person took off keeps its row, so nothing puts it back.
    status: fileCategoryStatusEnum().notNull(),
    setBy: filedValueSetByEnum().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.fileId, t.categoryId] }),
    index("FileCategory_categoryId_idx").on(t.categoryId),
  ],
);

/** One stored object of a file, which never changes, except that a bid's is replaced until its tender closes. The newest signed one is what people see, else the newest upload. */
export const fileVersions = pgTable(
  "FileVersion",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("file_version")),
    fileId: text()
      .notNull()
      .references(() => files.id, { onDelete: "cascade", onUpdate: "cascade" }),
    kind: fileVersionKindEnum().notNull(),
    // The R2 object key.
    storageKey: text().notNull(),
    // The R2 object key of a picture of its first page. Null when nobody's browser drew one.
    previewKey: text(),
    // The R2 object key of what the AI reads of an upload. Null when nobody's browser took one.
    sampleKey: text(),
    // The words of an upload, for search. Null when nobody's browser read any, as in a scan. A signed one has none, so
    // its upload's are searched and not the pages that sealing adds.
    text: text(),
    // How many pages come before the certificate and history that sealing adds. Null for an upload, which has none.
    contentPageCount: integer(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    // Sealing can run its last step again.
    uniqueIndex("FileVersion_fileId_storageKey_key").on(t.fileId, t.storageKey),
    index("FileVersion_text_idx").using("gin", sql`to_tsvector('simple', ${t.text})`),
    check(
      "FileVersion_contentPageCount_check",
      sql`(${t.kind} = 'SIGNED') = (${t.contentPageCount} IS NOT NULL)`,
    ),
  ],
);
