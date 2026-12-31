import { sql } from "drizzle-orm";
import {
  boolean,
  check,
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

import type * as JsonTypes from "../json-types";
import { users } from "./auth-tables";
import { estateMemberInviteStatusEnum, estateMemberRoleEnum } from "./enums";
import { avatarImages } from "./users";
import { vendors } from "./vendors";

type Access = {
  role: AnyPgColumn;
  isAdmin: AnyPgColumn;
  vendorId: AnyPgColumn;
};

/** A contractor works for a vendor, nobody else does, and none is an admin. */
// As text: Postgres refuses a value added to an enum in the transaction that adds it.
const isValidAccess = ({ role, isAdmin, vendorId }: Access) =>
  sql`(${role}::text = 'CONTRACTOR') = (${vendorId} IS NOT NULL) AND NOT (${isAdmin} AND ${vendorId} IS NOT NULL)`;

export const estates = pgTable(
  "Estate",
  {
    id: serial().primaryKey(),
    name: text().notNull(),
    url: text().notNull().unique(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    avatarImageId: text().references(() => avatarImages.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    ownerUserId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    estateGlobalSettingsId: text()
      .notNull()
      .unique()
      .references(() => estateGlobalSettings.id, { onDelete: "restrict", onUpdate: "cascade" }),
  },
  (t) => [index("Estate_name_idx").on(t.name), index("Estate_ownerUserId_idx").on(t.ownerUserId)],
);

export const estateMembers = pgTable(
  "EstateMember",
  {
    id: text().primaryKey(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    role: estateMemberRoleEnum().notNull(),
    // On top of the role, whichever it is.
    isAdmin: boolean().notNull().default(false),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // Set when the membership ends. The row stays, so the person's name stays on their past work.
    endedAt: timestamp({ precision: 3, mode: "date" }),
    // Who a contractor works for. Null for the estate's own people.
    vendorId: text().references((): AnyPgColumn => vendors.id, { onUpdate: "cascade" }),
  },
  (t) => [
    check("EstateMember_access_check", isValidAccess(t)),
    index("EstateMember_vendorId_idx").on(t.vendorId),
    unique("EstateMember_userId_estateId_key").on(t.userId, t.estateId),
    index("EstateMember_estateId_idx").on(t.estateId),
  ],
);

export const estateMemberInvites = pgTable(
  "EstateMemberInvite",
  {
    id: text().primaryKey(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    email: text().notNull(),
    token: text().notNull().unique(),
    status: estateMemberInviteStatusEnum().notNull().default("PENDING"),
    role: estateMemberRoleEnum().notNull(),
    isAdmin: boolean().notNull().default(false),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    expiresAt: timestamp({ precision: 3, mode: "date" }).notNull(),
    resentAt: timestamp({ precision: 3, mode: "date" }),
    // Who a contractor works for, as on the membership.
    vendorId: text().references((): AnyPgColumn => vendors.id, { onUpdate: "cascade" }),
  },
  (t) => [
    check("EstateMemberInvite_access_check", isValidAccess(t)),
    index("EstateMemberInvite_estateId_idx").on(t.estateId),
    index("EstateMemberInvite_vendorId_idx").on(t.vendorId),
  ],
);

// Nothing reads this table or `estateEmailVerifications` any more. They stay until the version before is no longer
// running, and a later migration drops them.
export const estateEmails = pgTable("EstateEmail", {
  estateId: integer()
    .primaryKey()
    .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
  createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  name: text().notNull(),
  email: text().notNull().unique(),
});

export const estateEmailVerifications = pgTable("EstateEmailVerification", {
  estateId: integer()
    .primaryKey()
    .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
  name: text().notNull(),
  email: text().notNull(),
  token: text().notNull().unique(),
  completed: boolean().notNull().default(false),
  expiresAt: timestamp({ precision: 3, mode: "date" }).notNull(),
  createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
});

export const estateGlobalSettings = pgTable(
  "EstateGlobalSettings",
  {
    id: text().primaryKey(),
    mcstNumber: text(),
    includeSenderDetails: boolean().notNull().default(true),
    includeSigningCertificate: boolean().notNull().default(true),
    documentTimezone: text().default("Asia/Singapore"),
    documentDateFormat: text().notNull().default("yyyy-MM-dd hh:mm a"),
    delegateDocumentOwnership: boolean().notNull().default(false),
    defaultRecipients: jsonb().$type<Array<JsonTypes.DefaultRecipient>>(),
    // The agent who gets new issues. `findDefaultOwner` picks one while it's null or they have left.
    issueOwnerId: integer().references(() => users.id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }),
    // Where members forward emails to add their files: the app's own address on the platform's mail domain. Set in the
    // database, since only whoever set up the app knows it. Null, all email is refused.
    filesEmail: text().unique(),
    // Unused: every member may email files. Dropped with `estateEmails`.
    fileEmailSenderIds: integer()
      .array()
      .notNull()
      .default(sql`'{}'::integer[]`),
    // Since when the estate's people can connect AI apps. Null while they can't.
    aiAccessSince: timestamp({ precision: 3, mode: "date" }),
    aiAccessById: integer().references(() => users.id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }),
  },
  // It's typed by hand, and an address that differed by a space or a capital would refuse every email.
  (t) => [
    check(
      "EstateGlobalSettings_filesEmail_check",
      sql`${t.filesEmail} = lower(btrim(${t.filesEmail}))`,
    ),
  ],
);

export const estateMonthlyStats = pgTable(
  "EstateMonthlyStat",
  {
    id: text().primaryKey(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    period: text().notNull(),
    documentCount: integer().notNull().default(0),
    emailCount: integer().notNull().default(0),
    apiCount: integer().notNull().default(0),
  },
  (t) => [
    unique("EstateMonthlyStat_estateId_period_key").on(t.estateId, t.period),
    index("EstateMonthlyStat_estateId_idx").on(t.estateId),
  ],
);
