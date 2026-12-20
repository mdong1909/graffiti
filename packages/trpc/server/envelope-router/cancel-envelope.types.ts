import { z } from 'zod';

import { ZSuccessResponseSchema } from '../schema';

export const ZCancelEnvelopeRequestSchema = z.object({
  envelopeId: z.string().describe('The ID of the envelope to cancel.'),
  reason: z.string().describe('The reason for cancelling the envelope.').optional(),
});

export const ZCancelEnvelopeResponseSchema = ZSuccessResponseSchema;

export type TCancelEnvelopeRequest = z.infer<typeof ZCancelEnvelopeRequestSchema>;
export type TCancelEnvelopeResponse = z.infer<typeof ZCancelEnvelopeResponseSchema>;
