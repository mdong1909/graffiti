import { boolean, integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { nanoid } from 'nanoid';
import { users } from './auth-tables';
import { webhookCallStatusEnum, webhookTriggerEventsEnum } from './enums';
import { teams } from './teams';

export const webhooks = pgTable('Webhook', {
  id: text()
    .primaryKey()
    .$defaultFn(() => nanoid()),
  webhookUrl: text().notNull(),
  version: integer().notNull().default(1),
  eventTriggers: webhookTriggerEventsEnum().array().notNull(),
  events: text().array().notNull().default([]),
  secret: text(),
  enabled: boolean().notNull().default(true),
  createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
  updatedAt: timestamp({ precision: 3, mode: 'date' })
    .notNull()
    .defaultNow()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
  userId: integer()
    .notNull()
    .references(() => users.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  teamId: integer()
    .notNull()
    .references(() => teams.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
});

export const webhookCalls = pgTable('WebhookCall', {
  id: text()
    .primaryKey()
    .$defaultFn(() => nanoid()),
  status: webhookCallStatusEnum().notNull(),
  url: text().notNull(),
  event: webhookTriggerEventsEnum(),
  eventType: text(),
  eventId: text(),
  requestBody: jsonb().notNull(),
  responseCode: integer().notNull(),
  responseHeaders: jsonb(),
  responseBody: jsonb(),
  createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
  webhookId: text()
    .notNull()
    .references(() => webhooks.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
});
