import { z } from 'zod';

import { ZSuccessResponseSchema } from '../schema';

export const ZDeleteDocumentRequestSchema = z.object({
  envelopeId: z.string(),
});

export const ZDeleteDocumentResponseSchema = ZSuccessResponseSchema;
