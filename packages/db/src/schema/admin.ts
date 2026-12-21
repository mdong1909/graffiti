import { boolean, index, integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

import type * as JsonTypes from '../json-types';
import { users } from './auth-tables';
import { adminRuleModeEnum } from './enums';
import { organisations } from './organisations';

export const adminRules = pgTable(
  'AdminRule',
  {
    id: text().primaryKey(),
    createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: 'date' })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    name: text().notNull(),
    description: text(),
    mode: adminRuleModeEnum().notNull(),
    trigger: text().$type<JsonTypes.AdminRuleTrigger>().notNull(),
    definition: jsonb().$type<JsonTypes.AdminRuleDefinition>().notNull(),
    priority: integer().notNull(),
    stopOnMatch: boolean().notNull(),
    exemptOrganisationIds: text().array().notNull().default([]),
  },
  (t) => [index('AdminRule_trigger_mode_priority_idx').on(t.trigger, t.mode, t.priority)],
);

export const adminRuleMatches = pgTable(
  'AdminRuleMatch',
  {
    id: text().primaryKey(),
    createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
    mode: adminRuleModeEnum().notNull(),
    trigger: text().$type<JsonTypes.AdminRuleTrigger>().notNull(),
    organisationId: text(),
    envelopeId: text(),
    eventSnapshot: jsonb().$type<JsonTypes.AdminRuleContext>().notNull(),
    actionsRun: jsonb().$type<JsonTypes.AdminRuleActionRuns>().notNull(),
    ruleId: text()
      .notNull()
      .references(() => adminRules.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    actorUserId: integer().references(() => users.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  },
  (t) => [
    index('AdminRuleMatch_ruleId_createdAt_idx').on(t.ruleId, t.createdAt),
    index('AdminRuleMatch_createdAt_idx').on(t.createdAt),
  ],
);

export const adminTags = pgTable(
  'AdminTag',
  {
    id: text().primaryKey(),
    createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: 'date' })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    type: text().$type<JsonTypes.AdminTagType>().notNull(),
    description: text().notNull(),
    userId: integer().references(() => users.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    organisationId: text().references(() => organisations.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    createdByUserId: integer().references(() => users.id, { onDelete: 'set null', onUpdate: 'cascade' }),
    adminRuleId: text().references(() => adminRules.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  },
  (t) => [index('AdminTag_userId_idx').on(t.userId), index('AdminTag_organisationId_idx').on(t.organisationId)],
);
