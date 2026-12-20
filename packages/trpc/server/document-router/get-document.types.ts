import { ZDocumentSchema } from '@graffiti/lib/types/document';
import { z } from 'zod';

export const ZGetDocumentRequestSchema = z.object({
  documentId: z.number(),
});

export const ZGetDocumentResponseSchema = ZDocumentSchema;

export type TGetDocumentRequest = z.infer<typeof ZGetDocumentRequestSchema>;
export type TGetDocumentResponse = z.infer<typeof ZGetDocumentResponseSchema>;
