import { z } from 'zod';

import { ZSuccessResponseSchema } from '../schema';

export const ZDeleteEnvelopeRequestSchema = z.object({
  envelopeId: z.string().describe('The ID of the envelope to delete.'),
});

export const ZDeleteEnvelopeResponseSchema = ZSuccessResponseSchema;
