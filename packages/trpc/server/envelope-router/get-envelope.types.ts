import { ZEnvelopeSchema } from '@graffiti/lib/types/envelope';
import { z } from 'zod';

export const ZGetEnvelopeRequestSchema = z.object({
  envelopeId: z.string(),
});

export const ZGetEnvelopeResponseSchema = ZEnvelopeSchema;

export type TGetEnvelopeRequest = z.infer<typeof ZGetEnvelopeRequestSchema>;
export type TGetEnvelopeResponse = z.infer<typeof ZGetEnvelopeResponseSchema>;
