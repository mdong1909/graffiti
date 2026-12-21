import { EnvelopeItemSchema } from '@graffiti/db/zod';
import { z } from 'zod';

import { ZDocumentTitleSchema } from '@graffiti/lib/types/envelope/envelope-schema';

export const ZUpdateEnvelopeItemsRequestSchema = z.object({
  envelopeId: z.string(),
  data: z
    .object({
      envelopeItemId: z.string().describe('The ID of the envelope item to update.'),
      order: z.number().int().min(1).optional(),
      title: ZDocumentTitleSchema.optional(),
    })
    .array()
    .min(1),
});

export const ZUpdateEnvelopeItemsResponseSchema = z.object({
  data: EnvelopeItemSchema.pick({
    id: true,
    order: true,
    title: true,
    envelopeId: true,
  }).array(),
});
