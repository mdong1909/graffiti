import { index, integer, jsonb, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";
import { nanoid } from "nanoid";

import type * as JsonTypes from "../json-types";
import { users } from "./auth-tables";
import { documentDatas } from "./documents";
import {
  documentDistributionMethodEnum,
  documentSigningOrderEnum,
  documentStatusEnum,
} from "./enums";
import { estates } from "./estates";
import { files } from "./files";

export const envelopes = pgTable(
  "Envelope",
  {
    id: text().primaryKey(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    completedAt: timestamp({ precision: 3, mode: "date" }),
    deletedAt: timestamp({ precision: 3, mode: "date" }),
    title: text().notNull(),
    status: documentStatusEnum().notNull().default("DRAFT"),
    qrToken: text(),
    signatureLevel: text().notNull(),
    authOptions: jsonb().$type<JsonTypes.DocumentAuthOptions>(),
    formValues: jsonb().$type<JsonTypes.DocumentFormValues>(),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    documentMetaId: text()
      .notNull()
      .unique()
      .references(() => documentMetas.id, { onDelete: "restrict", onUpdate: "cascade" }),
  },
  (t) => [
    index("Envelope_status_idx").on(t.status),
    index("Envelope_userId_idx").on(t.userId),
    index("Envelope_estateId_idx").on(t.estateId),
    index("Envelope_createdAt_idx").on(t.createdAt),
  ],
);

/** A contract's PDF. The constraint on `envelopeId` keeps it to one. */
export const envelopeItems = pgTable(
  "EnvelopeItem",
  {
    id: text().primaryKey(),
    title: text().notNull(),
    documentDataId: text()
      .notNull()
      .references(() => documentDatas.id, { onDelete: "cascade", onUpdate: "cascade" }),
    envelopeId: text()
      .notNull()
      .references(() => envelopes.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // The file it is about.
    fileId: text()
      .notNull()
      .references(() => files.id, { onDelete: "restrict", onUpdate: "cascade" }),
  },
  (t) => [
    unique("EnvelopeItem_documentDataId_key").on(t.documentDataId),
    index("EnvelopeItem_fileId_idx").on(t.fileId),
    unique("EnvelopeItem_envelopeId_key").on(t.envelopeId),
  ],
);

export const documentMetas = pgTable("DocumentMeta", {
  id: text()
    .primaryKey()
    .$defaultFn(() => nanoid()),
  message: text(),
  timezone: text().default("Asia/Singapore"),
  dateFormat: text().default("yyyy-MM-dd hh:mm a"),
  signingOrder: documentSigningOrderEnum().notNull().default("PARALLEL"),
  distributionMethod: documentDistributionMethodEnum().notNull().default("EMAIL"),
});
