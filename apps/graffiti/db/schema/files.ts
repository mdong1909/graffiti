import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { TAG_COLORS } from "@graffiti/shared/tags/colors.ts";
import type { TagUndo, TagPrediction } from "@graffiti/shared/tags/learning.ts";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  doublePrecision,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { users } from "./auth-tables";
import { fileCategoryStatusEnum, filedValueSetByEnum, fileVersionKindEnum } from "./enums";
import { estates } from "./estates";
import { tenderBids } from "./tenders";
import { vendors } from "./vendors";

/** What a file can be about, "Finance" or "Lifts". The estate's admins and agents keep the list. */
export const categories = pgTable(
  "Category",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("category")),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    name: text().notNull(),
    aliases: text().array().notNull().default([]),
    // Which files belong in it, in a sentence or two.
    description: text().notNull(),
    filingRules: text().array().notNull().default([]),
    rulesEnabled: boolean().notNull().default(true),
    // What its chips are drawn in. Whoever adds one picks it with `pickTagColor`.
    color: text({ enum: TAG_COLORS }).notNull().default("blue"),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("Category_estateId_name_key").on(t.estateId, sql`lower(${t.name})`)],
);

/** One file of the estate, from its upload. What it holds is in its versions. */
export const files = pgTable(
  "File",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("file")),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    uploadedById: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    // Who the uploader worked for then, whose contractors see it. Null for the estate's own uploads. `vendorId` is what
    // it's about, which anyone can change.
    uploadedByVendorId: text().references(() => vendors.id, { onUpdate: "cascade" }),
    // The vendor's bid it is, whose object is encrypted and stays shut until the tender closes. Null for any other file.
    bidId: text().references(() => tenderBids.id, { onDelete: "cascade", onUpdate: "cascade" }),
    contentType: text().notNull(),
    name: text().notNull(),
    description: text().notNull().default(""),
    descriptionSetBy: filedValueSetByEnum(),
    // Null until it is known.
    vendorId: text().references(() => vendors.id, { onUpdate: "cascade" }),
    vendorSetBy: filedValueSetByEnum(),
    brokerId: text().references(() => vendors.id, { onUpdate: "cascade" }),
    brokerSetBy: filedValueSetByEnum(),
    filingPattern: text(),
    tagFingerprint: text(),
    tagPredictions: jsonb().$type<Array<TagPrediction>>(),
    tagUndo: jsonb().$type<TagUndo>(),
    filingNotes: text(),
    // When the AI last answered which categories its newest upload is in. Null when it hasn't, or couldn't.
    categoriesCheckedAt: timestamp({ precision: 3, mode: "date" }),
    // When the last person signed it here. Null for a file that wasn't.
    signedAt: timestamp({ precision: 3, mode: "date" }),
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
    index("File_estateId_createdAt_idx").on(t.estateId, t.createdAt),
    uniqueIndex("File_bidId_key").on(t.bidId),
    index("File_brokerId_idx").on(t.brokerId),
    index("File_vendorId_idx").on(t.vendorId),
    index("File_uploadedByVendorId_idx").on(t.uploadedByVendorId),
    index("File_deletedAt_idx").on(t.deletedAt),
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
    example: text(),
    reviewerId: integer().references(() => users.id, { onDelete: "set null" }),
    baseline: doublePrecision(),
    adjustment: doublePrecision(),
    decidedAt: timestamp({ precision: 3, mode: "date" }),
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
    // its upload's are searched and not the pages that sealing adds. A form feed is between two pages.
    text: text(),
    // When the server read all of its words for search, or tried to. Null when it hasn't yet, and for a signed one and a
    // bid, which it leaves alone.
    textReadAt: timestamp({ precision: 3, mode: "date" }),
    // How many pages come before the certificate and history that sealing adds. Null for an upload, which has none.
    contentPageCount: integer(),
    // The SHA-256 of an upload as it was picked, before it was made smaller, to notice when it is uploaded again. Null
    // for a signed one, a bid, and an upload from before this was kept.
    sha256: text(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    // Sealing can run its last step again.
    uniqueIndex("FileVersion_fileId_storageKey_key").on(t.fileId, t.storageKey),
    index("FileVersion_sha256_idx").on(t.sha256),
    index("FileVersion_text_idx").using("gin", sql`to_tsvector('simple', ${t.text})`),
    check(
      "FileVersion_contentPageCount_check",
      sql`(${t.kind} = 'SIGNED') = (${t.contentPageCount} IS NOT NULL)`,
    ),
  ],
);

export const tagRuleReviews = pgTable(
  "TagRuleReview",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("category")),
    categoryId: text()
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    reviewerId: integer().references(() => users.id, { onDelete: "set null" }),
    pattern: text().notNull(),
    approved: boolean().notNull(),
    reviewedAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("TagRuleReview_decision").on(t.categoryId, t.pattern)],
);
