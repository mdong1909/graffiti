import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { nanoid } from "nanoid";

import type * as JsonTypes from "../json-types";
import { users } from "./auth-tables";
import { dataContents, documentDatas } from "./documents";
import {
  documentDistributionMethodEnum,
  documentSigningOrderEnum,
  documentSourceEnum,
  documentStatusEnum,
  envelopeTypeEnum,
  folderTypeEnum,
  templateTypeEnum,
} from "./enums";
import { files } from "./files";
import { teams } from "./teams";

export const folders = pgTable(
  "Folder",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => nanoid()),
    name: text().notNull(),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
    pinned: boolean().notNull().default(false),
    parentId: text().references((): AnyPgColumn => folders.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: "date" })
      .notNull()
      .defaultNow()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    type: folderTypeEnum().notNull(),
  },
  (t) => [
    index("Folder_userId_idx").on(t.userId),
    index("Folder_teamId_idx").on(t.teamId),
    index("Folder_parentId_idx").on(t.parentId),
    index("Folder_type_idx").on(t.type),
  ],
);

export const envelopes = pgTable(
  "Envelope",
  {
    id: text().primaryKey(),
    externalId: text(),
    type: envelopeTypeEnum().notNull(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    completedAt: timestamp({ precision: 3, mode: "date" }),
    deletedAt: timestamp({ precision: 3, mode: "date" }),
    title: text().notNull(),
    status: documentStatusEnum().notNull().default("DRAFT"),
    source: documentSourceEnum().notNull(),
    qrToken: text(),
    signatureLevel: text().notNull(),
    authOptions: jsonb().$type<JsonTypes.DocumentAuthOptions>(),
    formValues: jsonb().$type<JsonTypes.DocumentFormValues>(),
    templateType: templateTypeEnum().notNull().default("PRIVATE"),
    publicTitle: text().notNull().default(""),
    publicDescription: text().notNull().default(""),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
    folderId: text().references(() => folders.id, { onDelete: "set null", onUpdate: "cascade" }),
    documentMetaId: text()
      .notNull()
      .unique()
      .references(() => documentMetas.id, { onDelete: "restrict", onUpdate: "cascade" }),
  },
  (t) => [
    index("Envelope_type_idx").on(t.type),
    index("Envelope_status_idx").on(t.status),
    index("Envelope_userId_idx").on(t.userId),
    index("Envelope_teamId_idx").on(t.teamId),
    index("Envelope_folderId_idx").on(t.folderId),
    index("Envelope_createdAt_idx").on(t.createdAt),
  ],
);

export const envelopeItems = pgTable(
  "EnvelopeItem",
  {
    id: text().primaryKey(),
    title: text().notNull(),
    order: integer().notNull(),
    documentDataId: text()
      .notNull()
      .references(() => documentDatas.id, { onDelete: "cascade", onUpdate: "cascade" }),
    envelopeId: text()
      .notNull()
      .references(() => envelopes.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // The file it is about. Null until the contract is completed and filed.
    fileId: text().references(() => files.id, { onDelete: "restrict", onUpdate: "cascade" }),
  },
  (t) => [
    unique("EnvelopeItem_documentDataId_key").on(t.documentDataId),
    index("EnvelopeItem_fileId_idx").on(t.fileId),
    index("EnvelopeItem_envelopeId_idx").on(t.envelopeId),
  ],
);

export const envelopeContents = pgTable(
  "EnvelopeContent",
  {
    id: text().primaryKey(),
    envelopeId: text()
      .notNull()
      .references(() => envelopes.id, { onDelete: "cascade", onUpdate: "cascade" }),
    envelopeItemId: text()
      .notNull()
      .references(() => envelopeItems.id, { onDelete: "cascade", onUpdate: "cascade" }),
    contentMeta: jsonb().$type<JsonTypes.EnvelopeContentMeta>().notNull(),
    dataContentId: text().references(() => dataContents.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
  },
  (t) => [
    index("EnvelopeContent_envelopeId_idx").on(t.envelopeId),
    index("EnvelopeContent_envelopeItemId_idx").on(t.envelopeItemId),
  ],
);

export const envelopeAttachments = pgTable(
  "EnvelopeAttachment",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => nanoid()),
    type: text().$type<"link">().notNull(),
    label: text().notNull(),
    data: text().notNull(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    envelopeId: text()
      .notNull()
      .references(() => envelopes.id, { onDelete: "cascade", onUpdate: "cascade" }),
  },
  (t) => [index("EnvelopeAttachment_envelopeId_idx").on(t.envelopeId)],
);

export const documentMetas = pgTable("DocumentMeta", {
  id: text()
    .primaryKey()
    .$defaultFn(() => nanoid()),
  subject: text(),
  message: text(),
  timezone: text().default("Etc/UTC"),
  dateFormat: text().default("yyyy-MM-dd hh:mm a"),
  redirectUrl: text(),
  signingOrder: documentSigningOrderEnum().notNull().default("PARALLEL"),
  allowDictateNextSigner: boolean().notNull().default(false),
  typedSignatureEnabled: boolean().notNull().default(true),
  uploadSignatureEnabled: boolean().notNull().default(true),
  drawSignatureEnabled: boolean().notNull().default(true),
  language: text().notNull().default("en"),
  distributionMethod: documentDistributionMethodEnum().notNull().default("EMAIL"),
  emailSettings: jsonb().$type<JsonTypes.DocumentEmailSettings>(),
  emailReplyTo: text(),
  envelopeExpirationPeriod: jsonb().$type<JsonTypes.EnvelopeExpirationPeriod>(),
  reminderSettings: jsonb().$type<JsonTypes.EnvelopeReminderSettings>(),
  allowDocumentRejection: boolean().notNull().default(true),
});

export const documentShareLinks = pgTable(
  "DocumentShareLink",
  {
    id: serial().primaryKey(),
    email: text().notNull(),
    slug: text().notNull().unique(),
    envelopeId: text()
      .notNull()
      .references(() => envelopes.id, { onDelete: "cascade", onUpdate: "cascade" }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
  },
  (t) => [unique("DocumentShareLink_envelopeId_email_key").on(t.envelopeId, t.email)],
);
