import { boolean, index, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';
import { nanoid } from 'nanoid';
import { identityProviderEnum, roleEnum, userSecurityAuditLogTypeEnum } from './enums';
import { teams } from './teams';

export const users = pgTable(
  'User',
  {
    id: serial().primaryKey(),
    name: text(),
    email: text().notNull().unique(),
    emailVerified: timestamp({ precision: 3, mode: 'date' }),
    password: text(),
    source: text(),
    signature: text(),
    createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: 'date' })
      .notNull()
      .defaultNow()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    lastSignedIn: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
    roles: roleEnum().array().notNull().default(['USER']),
    identityProvider: identityProviderEnum().notNull().default('GRAFFITI'),
    avatarImageId: text().references(() => avatarImages.id, { onDelete: 'set null', onUpdate: 'cascade' }),
    disabled: boolean().notNull().default(false),
    twoFactorSecret: text(),
    twoFactorEnabled: boolean().notNull().default(false),
    twoFactorBackupCodes: text(),
  },
  (t) => [index('User_email_idx').on(t.email)],
);

export const teamProfiles = pgTable('TeamProfile', {
  id: text()
    .primaryKey()
    .$defaultFn(() => nanoid()),
  enabled: boolean().notNull().default(false),
  teamId: integer()
    .notNull()
    .unique()
    .references(() => teams.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  bio: text(),
});

export const userSecurityAuditLogs = pgTable('UserSecurityAuditLog', {
  id: serial().primaryKey(),
  userId: integer()
    .notNull()
    .references(() => users.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
  type: userSecurityAuditLogTypeEnum().notNull(),
  userAgent: text(),
  ipAddress: text(),
});

export const avatarImages = pgTable('AvatarImage', {
  id: text()
    .primaryKey()
    .$defaultFn(() => nanoid()),
  bytes: text().notNull(),
});
