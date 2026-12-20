import { index, integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { nanoid } from 'nanoid';

import type * as JsonTypes from '../json-types';
import { documentDataTypeEnum } from './enums';
import { envelopes } from './envelopes';

export const documentAuditLogs = pgTable(
  'DocumentAuditLog',
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => nanoid()),
    envelopeId: text().references(() => envelopes.id, { onDelete: 'set null', onUpdate: 'cascade' }),
    createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
    type: text().notNull(),
    data: jsonb().notNull(),
    name: text(),
    email: text(),
    userId: integer(),
    userAgent: text(),
    ipAddress: text(),
  },
  (t) => [index('DocumentAuditLog_envelopeId_idx').on(t.envelopeId)],
);

export const documentDatas = pgTable('DocumentData', {
  id: text()
    .primaryKey()
    .$defaultFn(() => nanoid()),
  type: documentDataTypeEnum().notNull(),
  data: text().notNull(),
  initialData: text().notNull(),
});

export const dataContents = pgTable('DataContent', {
  id: text().primaryKey(),
  type: documentDataTypeEnum().notNull(),
  data: text().notNull(),
  metadata: jsonb().$type<JsonTypes.DataContentMeta>().notNull(),
});
