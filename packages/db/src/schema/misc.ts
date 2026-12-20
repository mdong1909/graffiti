import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';
import { nanoid } from 'nanoid';
import { backgroundJobStatusEnum, backgroundJobTaskStatusEnum } from './enums';
import { users } from './users';

export const siteSettings = pgTable('SiteSettings', {
  id: text().primaryKey(),
  enabled: boolean().notNull().default(false),
  data: jsonb().notNull(),
  lastModifiedByUserId: integer().references(() => users.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  lastModifiedAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
});

export const backgroundJobs = pgTable('BackgroundJob', {
  id: text()
    .primaryKey()
    .$defaultFn(() => nanoid()),
  status: backgroundJobStatusEnum().notNull().default('PENDING'),
  payload: jsonb(),
  retried: integer().notNull().default(0),
  maxRetries: integer().notNull().default(3),
  jobId: text().notNull(),
  name: text().notNull(),
  version: text().notNull(),
  submittedAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
  updatedAt: timestamp({ precision: 3, mode: 'date' })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
  completedAt: timestamp({ precision: 3, mode: 'date' }),
  lastRetriedAt: timestamp({ precision: 3, mode: 'date' }),
});

export const backgroundJobTasks = pgTable('BackgroundJobTask', {
  id: text().primaryKey(),
  name: text().notNull(),
  status: backgroundJobTaskStatusEnum().notNull().default('PENDING'),
  result: jsonb(),
  retried: integer().notNull().default(0),
  maxRetries: integer().notNull().default(3),
  createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
  updatedAt: timestamp({ precision: 3, mode: 'date' })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
  completedAt: timestamp({ precision: 3, mode: 'date' }),
  jobId: text()
    .notNull()
    .references(() => backgroundJobs.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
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
