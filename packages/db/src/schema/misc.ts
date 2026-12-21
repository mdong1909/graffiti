import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';
import { users } from './auth-tables';

export const siteSettings = pgTable('SiteSettings', {
  id: text().primaryKey(),
  enabled: boolean().notNull().default(false),
  data: jsonb().notNull(),
  lastModifiedByUserId: integer().references(() => users.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  lastModifiedAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
});

export const counters = pgTable('Counter', {
  id: text().primaryKey(),
  value: integer().notNull(),
});

export const rateLimits = pgTable(
  'RateLimit',
  {
    key: text().notNull(),
    action: text().notNull(),
    bucket: timestamp({ precision: 3, mode: 'date' }).notNull(),
    count: integer().notNull().default(1),
    createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.key, t.action, t.bucket] }), index('RateLimit_createdAt_idx').on(t.createdAt)],
);
