import { index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

import type * as JsonTypes from '../json-types';
import { users } from './auth-tables';
import { organisations } from './organisations';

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
  },
  (t) => [index('AdminTag_userId_idx').on(t.userId), index('AdminTag_organisationId_idx').on(t.organisationId)],
);
