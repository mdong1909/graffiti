import { z } from 'zod';

export const ZResealDocumentRequestSchema = z.object({
  id: z.string(),
});

export const ZResealDocumentResponseSchema = z.void();
