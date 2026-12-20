import { DocumentSource, DocumentStatus } from '@graffiti/db/enums';
import { ZDocumentManySchema } from '@graffiti/lib/types/document';
import { ZFindResultResponse, ZFindSearchParamsSchema } from '@graffiti/lib/types/search-params';
import { z } from 'zod';

export const ZFindDocumentsRequestSchema = ZFindSearchParamsSchema.extend({
  templateId: z.number().describe('Filter documents by the template ID used to create it.').optional(),
  source: z.nativeEnum(DocumentSource).describe('Filter documents by how it was created.').optional(),
  status: z.nativeEnum(DocumentStatus).describe('Filter documents by the current status').optional(),
  hasExpiredRecipients: z
    .enum(['true', 'false'])
    .describe('Filter for documents that have at least one recipient whose signing link has expired.')
    .transform((value) => value === 'true')
    .optional(),
  folderId: z
    .string()
    .describe(
      'Filter documents by folder ID. When omitted, only root-level documents (not in any folder) are returned.',
    )
    .optional(),
  orderByColumn: z.enum(['createdAt']).optional(),
  orderByDirection: z.enum(['asc', 'desc']).describe('').default('desc'),
});

export const ZFindDocumentsResponseSchema = ZFindResultResponse.extend({
  data: ZDocumentManySchema.array(),
});

export type TFindDocumentsRequest = z.infer<typeof ZFindDocumentsRequestSchema>;
export type TFindDocumentsResponse = z.infer<typeof ZFindDocumentsResponseSchema>;
