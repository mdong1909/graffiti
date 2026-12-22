import { boolean, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { nanoid } from "nanoid";

import { users } from "./auth-tables";
import { userSecurityAuditLogTypeEnum } from "./enums";
import { teams } from "./teams";

export const teamProfiles = pgTable("TeamProfile", {
  id: text()
    .primaryKey()
    .$defaultFn(() => nanoid()),
  enabled: boolean().notNull().default(false),
  teamId: integer()
    .notNull()
    .unique()
    .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
  bio: text(),
});

export const userSecurityAuditLogs = pgTable("UserSecurityAuditLog", {
  id: serial().primaryKey(),
  userId: integer()
    .notNull()
    .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
  createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  type: userSecurityAuditLogTypeEnum().notNull(),
  userAgent: text(),
  ipAddress: text(),
});

export const avatarImages = pgTable("AvatarImage", {
  id: text()
    .primaryKey()
    .$defaultFn(() => nanoid()),
  key: text().notNull(),
});
