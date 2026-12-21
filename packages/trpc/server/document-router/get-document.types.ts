import { ZDocumentSchema } from '@graffiti/lib/types/document';
import { z } from 'zod';

export const ZGetDocumentRequestSchema = z.object({
  envelopeId: z.string(),
});

export const ZGetDocumentResponseSchema = ZDocumentSchema;
