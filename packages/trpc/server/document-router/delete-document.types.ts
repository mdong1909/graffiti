import { z } from 'zod';

import { ZSuccessResponseSchema } from '../schema';

export const ZDeleteDocumentRequestSchema = z.object({
  documentId: z.number(),
});

export const ZDeleteDocumentResponseSchema = ZSuccessResponseSchema;
