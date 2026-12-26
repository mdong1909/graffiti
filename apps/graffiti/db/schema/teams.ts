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
import { teamMemberInviteStatusEnum, teamMemberRoleEnum } from "./enums";
import { avatarImages } from "./users";

export const teams = pgTable(
  "Team",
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
    teamGlobalSettingsId: text()
      .notNull()
      .unique()
      .references(() => teamGlobalSettings.id, { onDelete: "restrict", onUpdate: "cascade" }),
  },
  (t) => [index("Team_name_idx").on(t.name), index("Team_ownerUserId_idx").on(t.ownerUserId)],
);

export const teamMembers = pgTable(
  "TeamMember",
  {
    id: text().primaryKey(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    role: teamMemberRoleEnum().notNull(),
    // On top of the role, whichever it is.
    isAdmin: boolean().notNull().default(false),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // Set when the membership ends. The row stays, so the person's name stays on their past work.
    endedAt: timestamp({ precision: 3, mode: "date" }),
  },
  (t) => [
    unique("TeamMember_userId_teamId_key").on(t.userId, t.teamId),
    index("TeamMember_teamId_idx").on(t.teamId),
  ],
);

export const teamMemberInvites = pgTable(
  "TeamMemberInvite",
  {
    id: text().primaryKey(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    email: text().notNull(),
    token: text().notNull().unique(),
    status: teamMemberInviteStatusEnum().notNull().default("PENDING"),
    role: teamMemberRoleEnum().notNull(),
    isAdmin: boolean().notNull().default(false),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
    expiresAt: timestamp({ precision: 3, mode: "date" }).notNull(),
    resentAt: timestamp({ precision: 3, mode: "date" }),
  },
  (t) => [index("TeamMemberInvite_teamId_idx").on(t.teamId)],
);

export const teamEmails = pgTable("TeamEmail", {
  teamId: integer()
    .primaryKey()
    .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
  createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  name: text().notNull(),
  email: text().notNull().unique(),
});

export const teamEmailVerifications = pgTable("TeamEmailVerification", {
  teamId: integer()
    .primaryKey()
    .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
  name: text().notNull(),
  email: text().notNull(),
  token: text().notNull().unique(),
  completed: boolean().notNull().default(false),
  expiresAt: timestamp({ precision: 3, mode: "date" }).notNull(),
  createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
});

export const teamGlobalSettings = pgTable("TeamGlobalSettings", {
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

export const teamMonthlyStats = pgTable(
  "TeamMonthlyStat",
  {
    id: text().primaryKey(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
    period: text().notNull(),
    documentCount: integer().notNull().default(0),
    emailCount: integer().notNull().default(0),
    apiCount: integer().notNull().default(0),
  },
  (t) => [
    unique("TeamMonthlyStat_teamId_period_key").on(t.teamId, t.period),
    index("TeamMonthlyStat_teamId_idx").on(t.teamId),
  ],
);
