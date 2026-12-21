import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';
import { customAlphabet } from 'nanoid';

import type * as JsonTypes from '../json-types';
import { fieldTypeEnum } from './enums';
import { envelopeItems, envelopes } from './envelopes';
import { recipients } from './recipients';

// Same shape as `generateDatabaseId` in `@graffiti/lib/universal/id`, which this package cannot import.
const fieldIdSuffix = customAlphabet('abcdefhiklmnorstuvwxyz', 16);

export const fields = pgTable(
  'Field',
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => `field_${fieldIdSuffix()}`),
    externalId: varchar({ length: 255 }),
    groupId: varchar({ length: 255 }),
    envelopeId: text()
      .notNull()
      .references(() => envelopes.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    envelopeItemId: text()
      .notNull()
      .references(() => envelopeItems.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    recipientId: integer()
      .notNull()
      .references(() => recipients.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    type: fieldTypeEnum().notNull(),
    page: integer().notNull(),
    positionX: numeric({ precision: 65, scale: 30 }).notNull().default('0'),
    positionY: numeric({ precision: 65, scale: 30 }).notNull().default('0'),
    width: numeric({ precision: 65, scale: 30 }).notNull().default('-1'),
    height: numeric({ precision: 65, scale: 30 }).notNull().default('-1'),
    customText: text().notNull(),
    inserted: boolean().notNull(),
    fieldMeta: jsonb().$type<JsonTypes.FieldMeta>(),
  },
  (t) => [
    index('Field_envelopeId_idx').on(t.envelopeId),
    index('Field_envelopeItemId_idx').on(t.envelopeItemId),
    index('Field_recipientId_idx').on(t.recipientId),
  ],
);

export const signatures = pgTable(
  'Signature',
  {
    id: serial().primaryKey(),
    created: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
    recipientId: integer()
      .notNull()
      .references(() => recipients.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    fieldId: text()
      .notNull()
      .unique()
      .references(() => fields.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    signatureImageAsBase64: text(),
    typedSignature: text(),
  },
  (t) => [index('Signature_recipientId_idx').on(t.recipientId)],
);
