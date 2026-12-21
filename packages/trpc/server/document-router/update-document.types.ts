import { ZDocumentLiteSchema } from '@graffiti/lib/types/document';
import { ZDocumentAccessAuthTypesSchema, ZDocumentActionAuthTypesSchema } from '@graffiti/lib/types/document-auth';
import { ZDocumentMetaCreateSchema } from '@graffiti/lib/types/document-meta';
import { z } from 'zod';

import { ZDocumentExternalIdSchema, ZDocumentTitleSchema, ZDocumentVisibilitySchema } from './schema';

export const ZUpdateDocumentRequestSchema = z.object({
  envelopeId: z.string(),
  data: z
    .object({
      title: ZDocumentTitleSchema.optional(),
      externalId: ZDocumentExternalIdSchema.nullish(),
      visibility: ZDocumentVisibilitySchema.optional(),
      globalAccessAuth: z.array(ZDocumentAccessAuthTypesSchema).optional(),
      globalActionAuth: z.array(ZDocumentActionAuthTypesSchema).optional(),
      folderId: z.string().nullish(),
    })
    .optional(),
  meta: ZDocumentMetaCreateSchema.optional(),
});

export const ZUpdateDocumentResponseSchema = ZDocumentLiteSchema;
