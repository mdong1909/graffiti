import { z } from 'zod';

export const ZDeleteDocumentRequestSchema = z.object({
  id: z.string(),
  reason: z.string(),
});

export const ZDeleteDocumentResponseSchema = z.void();
