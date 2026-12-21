import { DocumentDataSchema } from '@graffiti/db/zod';
import { DocumentMetaSchema } from '@graffiti/db/zod';
import { EnvelopeSchema } from '@graffiti/db/zod';
import { EnvelopeItemSchema } from '@graffiti/db/zod';
import { FolderSchema } from '@graffiti/db/zod';
import { TeamSchema } from '@graffiti/db/zod';
import { UserSchema } from '@graffiti/db/zod';
import { z } from 'zod';

import { ZFieldSchema } from './field';
import { ZRecipientLiteSchema } from './recipient';

const ZDocumentBaseSchema = EnvelopeSchema.pick({
  visibility: true,
  status: true,
  source: true,
  externalId: true,
  userId: true,
  authOptions: true,
  formValues: true,
  title: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
  deletedAt: true,
  teamId: true,
  folderId: true,
  internalVersion: true,
}).extend({
  envelopeId: z.string(),
});

/**
 * The full document response schema.
 *
 * Mainly used for returning a single document from the API.
 */
export const ZDocumentSchema = ZDocumentBaseSchema.extend({
  // Todo: Maybe we want to alter this a bit since this returns a lot of data.
  documentData: DocumentDataSchema.pick({
    id: true,
    data: true,
    initialData: true,
  }).extend({
    envelopeItemId: z.string(),
  }),
  documentMeta: DocumentMetaSchema.pick({
    signingOrder: true,
    distributionMethod: true,
    id: true,
    subject: true,
    message: true,
    timezone: true,
    dateFormat: true,
    redirectUrl: true,
    typedSignatureEnabled: true,
    uploadSignatureEnabled: true,
    drawSignatureEnabled: true,
    allowDictateNextSigner: true,
    allowDocumentRejection: true,
    language: true,
    emailSettings: true,
    emailReplyTo: true,
    envelopeExpirationPeriod: true,
    reminderSettings: true,
  }).extend({
    password: z.string().nullable().default(null),
  }),
  envelopeItems: EnvelopeItemSchema.pick({
    id: true,
    envelopeId: true,
  }).array(),

  folder: FolderSchema.pick({
    id: true,
    name: true,
    type: true,
    visibility: true,
    userId: true,
    teamId: true,
    pinned: true,
    parentId: true,
    createdAt: true,
    updatedAt: true,
  }).nullable(),
  recipients: ZRecipientLiteSchema.array(),
  fields: ZFieldSchema.array(),
});

/**
 * A lite version of the document response schema without relations.
 */
export const ZDocumentLiteSchema = ZDocumentBaseSchema;

/**
 * A version of the document response schema when returning multiple documents at once from a single API endpoint.
 */
export const ZDocumentManySchema = ZDocumentBaseSchema.extend({
  user: UserSchema.pick({
    id: true,
    name: true,
    email: true,
  }),
  recipients: ZRecipientLiteSchema.array(),
  team: TeamSchema.pick({
    id: true,
    url: true,
  }).nullable(),
});

export type TDocumentMany = z.infer<typeof ZDocumentManySchema>;

export type DocumentDataVersion = 'initial' | 'current';
