import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";
import { nanoid } from "nanoid";

import type * as JsonTypes from "../json-types";
import { users } from "./auth-tables";
import { bytea } from "./custom-types";
import {
  identityConfirmationMethodEnum,
  readStatusEnum,
  recipientRoleEnum,
  sendStatusEnum,
  signingStatusEnum,
} from "./enums";
import { envelopes } from "./envelopes";

export const recipients = pgTable(
  "Recipient",
  {
    id: serial().primaryKey(),
    envelopeId: text()
      .notNull()
      .references(() => envelopes.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // The member who is asked to sign, however their email changes later. Null for a vendor, who signs by link, and
    // for someone who joins only after the document was sent, until they do.
    userId: integer().references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    email: varchar({ length: 255 }).notNull(),
    name: varchar({ length: 255 }).notNull().default(""),
    token: text().notNull(),
    documentDeletedAt: timestamp({ precision: 3, mode: "date" }),
    expiresAt: timestamp({ precision: 3, mode: "date" }),
    expirationNotifiedAt: timestamp({ precision: 3, mode: "date" }),
    sentAt: timestamp({ precision: 3, mode: "date" }),
    signedAt: timestamp({ precision: 3, mode: "date" }),
    lastReminderSentAt: timestamp({ precision: 3, mode: "date" }),
    nextReminderAt: timestamp({ precision: 3, mode: "date" }),
    reminderCount: integer().notNull().default(0),
    authOptions: jsonb().$type<JsonTypes.RecipientAuthOptions>(),
    signingOrder: integer(),
    rejectionReason: text(),
    role: recipientRoleEnum().notNull().default("SIGNER"),
    readStatus: readStatusEnum().notNull().default("NOT_OPENED"),
    signingStatus: signingStatusEnum().notNull().default("NOT_SIGNED"),
    sendStatus: sendStatusEnum().notNull().default("NOT_SENT"),
  },
  (t) => [
    index("Recipient_token_idx").on(t.token),
    index("Recipient_userId_idx").on(t.userId),
    index("Recipient_email_idx").on(t.email),
    index("Recipient_envelopeId_idx").on(t.envelopeId),
    index("Recipient_signedAt_idx").on(t.signedAt),
    index("Recipient_expiresAt_idx").on(t.expiresAt),
    index("Recipient_email_documentDeletedAt_envelopeId_idx").on(
      t.email,
      t.documentDeletedAt,
      t.envelopeId,
    ),
    index("Recipient_email_envelopeId_idx").on(t.email, t.envelopeId),
    index("Recipient_email_signingStatus_envelopeId_role_idx").on(
      t.email,
      t.signingStatus,
      t.envelopeId,
      t.role,
    ),
    index("Recipient_nextReminderAt_idx").on(t.nextReminderAt),
    index("Recipient_email_trgm_idx").using("gin", t.email.op("gin_trgm_ops")),
    index("Recipient_name_trgm_idx").using("gin", t.name.op("gin_trgm_ops")),
    // Sequencing, signing groups and assistant scoping all position a recipient by its
    // order. A CC never takes a turn, so only CCs may go without one.
    check(
      "Recipient_signingOrder_required_check",
      sql`${t.role} = 'CC' OR ${t.signingOrder} IS NOT NULL`,
    ),
  ],
);

export const cscCredentials = pgTable("CscCredential", {
  id: text()
    .primaryKey()
    .$defaultFn(() => nanoid()),
  providerId: text().notNull(),
  credentialId: text().notNull(),
  certCache: bytea(),
  signatureAlgorithm: text().notNull(),
  keyType: text().notNull(),
  digestAlgorithm: text().notNull(),
  keyLenBits: integer(),
  signAlgoParams: text(),
  serviceTokenCiphertext: bytea(),
  serviceTokenExpiresAt: timestamp({ precision: 3, mode: "date" }),
  recipientId: integer()
    .notNull()
    .unique()
    .references(() => recipients.id, { onDelete: "cascade", onUpdate: "cascade" }),
  createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp({ precision: 3, mode: "date" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const cscSessions = pgTable("CscSession", {
  id: text()
    .primaryKey()
    .$defaultFn(() => nanoid()),
  envelopeId: text().notNull(),
  signingTime: timestamp({ precision: 3, mode: "date" }).notNull(),
  itemsJson: jsonb().$type<JsonTypes.CscSessionItems>().notNull(),
  encryptedSad: bytea(),
  sadExpiresAt: timestamp({ precision: 3, mode: "date" }),
  // How a signer with an account confirmed before being sent to the provider. The confirmation itself is used up then.
  confirmedWith: identityConfirmationMethodEnum(),
  createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  recipientId: integer()
    .notNull()
    .unique()
    .references(() => recipients.id, { onDelete: "cascade", onUpdate: "cascade" }),
});
