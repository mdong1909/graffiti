import { ZEditorEnvelopeSchema } from '@graffiti/lib/types/envelope-editor';
import { z } from 'zod';

export const ZGetEditorEnvelopeRequestSchema = z.object({
  envelopeId: z.string(),
});

export const ZGetEditorEnvelopeResponseSchema = ZEditorEnvelopeSchema;
