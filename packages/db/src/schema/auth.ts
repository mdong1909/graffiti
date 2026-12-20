import { bigint, boolean, index, integer, jsonb, pgTable, serial, text, timestamp, unique } from 'drizzle-orm/pg-core';
import { nanoid } from 'nanoid';
import { bytea } from './custom-types';
import { users } from './users';

export const passwordResetTokens = pgTable('PasswordResetToken', {
  id: serial().primaryKey(),
  token: text().notNull().unique(),
  createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
  expiry: timestamp({ precision: 3, mode: 'date' }).notNull(),
  userId: integer()
    .notNull()
    .references(() => users.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
});

export const passkeys = pgTable('Passkey', {
  id: text()
    .primaryKey()
    .$defaultFn(() => nanoid()),
  userId: integer()
    .notNull()
    .references(() => users.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  name: text().notNull(),
  createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
  updatedAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
  lastUsedAt: timestamp({ precision: 3, mode: 'date' }),
  credentialId: bytea().notNull(),
  credentialPublicKey: bytea().notNull(),
  counter: bigint({ mode: 'number' }).notNull(),
  credentialDeviceType: text().notNull(),
  credentialBackedUp: boolean().notNull(),
  transports: text().array().notNull(),
});

export const anonymousVerificationTokens = pgTable('AnonymousVerificationToken', {
  id: text()
    .primaryKey()
    .$defaultFn(() => nanoid()),
  token: text().notNull().unique(),
  expiresAt: timestamp({ precision: 3, mode: 'date' }).notNull(),
  createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
});

export const verificationTokens = pgTable('VerificationToken', {
  id: serial().primaryKey(),
  secondaryId: text()
    .notNull()
    .unique()
    .$defaultFn(() => nanoid()),
  identifier: text().notNull(),
  token: text().notNull().unique(),
  completed: boolean().notNull().default(false),
  expires: timestamp({ precision: 3, mode: 'date' }).notNull(),
  createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
  metadata: jsonb(),
  userId: integer()
    .notNull()
    .references(() => users.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
});

export const accounts = pgTable(
  'Account',
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => nanoid()),
    createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    type: text().notNull(),
    provider: text().notNull(),
    providerAccountId: text().notNull(),
    refresh_token: text(),
    access_token: text(),
    expires_at: integer(),
    created_at: integer(),
    ext_expires_in: integer(),
    token_type: text(),
    scope: text(),
    id_token: text(),
    session_state: text(),
    password: text(),
  },
  (t) => [unique('Account_provider_providerAccountId_key').on(t.provider, t.providerAccountId)],
);

export const sessions = pgTable(
  'Session',
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => nanoid()),
    sessionToken: text().notNull().unique(),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    ipAddress: text(),
    userAgent: text(),
    expiresAt: timestamp({ precision: 3, mode: 'date' }).notNull(),
    createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: 'date' })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
  },
  (t) => [index('Session_userId_idx').on(t.userId), index('Session_sessionToken_idx').on(t.sessionToken)],
);
