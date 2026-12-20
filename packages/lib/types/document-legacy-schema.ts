/**
 * Legacy Document schema to confirm backwards API compatibility since
 * we migrated Documents to Envelopes.
 */

import { DocumentSource, DocumentStatus, DocumentVisibility } from '@graffiti/db/enums';
import { z } from 'zod';

import { ZDocumentAuthOptionsSchema } from './document-auth';
import { ZDocumentFormValuesSchema } from './document-form-values';

/////////////////////////////////////////
// DOCUMENT SCHEMA
/////////////////////////////////////////

export const LegacyDocumentSchema = z.object({
  visibility: z.nativeEnum(DocumentVisibility),
  status: z.nativeEnum(DocumentStatus),
  source: z.nativeEnum(DocumentSource),
  id: z.number(),
  qrToken: z.string().describe('The token for viewing the document using the QR code on the certificate.').nullable(),
  externalId: z.string().describe('A custom external ID you can use to identify the document.').nullable(),
  userId: z.number().describe('The ID of the user that created this document.'),
  teamId: z.number(),
  /**
   * [DocumentAuthOptions]
   */
  authOptions: ZDocumentAuthOptionsSchema.nullable(),
  /**
   * [DocumentFormValues]
   */
  formValues: ZDocumentFormValuesSchema.nullable(),
  title: z.string(),
  documentDataId: z.string(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  completedAt: z.coerce.date().nullable(),
  deletedAt: z.coerce.date().nullable(),
  templateId: z.number().nullable(),
  folderId: z.string().nullable(),
});

export type Document = z.infer<typeof LegacyDocumentSchema>;
