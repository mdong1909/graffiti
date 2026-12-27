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

import type * as JsonTypes from "../json-types";
import { users } from "./auth-tables";
import { estateMemberInviteStatusEnum, estateMemberRoleEnum } from "./enums";
import { avatarImages } from "./users";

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
  },
  (t) => [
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
  },
  (t) => [index("EstateMemberInvite_estateId_idx").on(t.estateId)],
);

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

export const estateGlobalSettings = pgTable("EstateGlobalSettings", {
  id: text().primaryKey(),
  mcstNumber: text(),
  includeSenderDetails: boolean().notNull().default(true),
  includeSigningCertificate: boolean().notNull().default(true),
  documentTimezone: text().default("Asia/Singapore"),
  documentDateFormat: text().notNull().default("yyyy-MM-dd hh:mm a"),
  delegateDocumentOwnership: boolean().notNull().default(false),
  defaultRecipients: jsonb().$type<Array<JsonTypes.DefaultRecipient>>(),
  // The agent who gets new issues. `findDefaultOwner` picks one while it's null or they have left.
  issueOwnerId: integer().references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
});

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
