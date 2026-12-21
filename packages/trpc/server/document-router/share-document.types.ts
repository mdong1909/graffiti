import { DocumentShareLinkSchema } from '@graffiti/db/zod';
import { z } from 'zod';

export const ZShareDocumentRequestSchema = z.object({
  envelopeId: z.string(),
  token: z.string().optional(),
});

export const ZShareDocumentResponseSchema = DocumentShareLinkSchema.pick({
  slug: true,
  email: true,
});

export type TShareDocumentRequest = z.infer<typeof ZShareDocumentRequestSchema>;
