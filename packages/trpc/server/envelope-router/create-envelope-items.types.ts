import EnvelopeItemSchema from '@graffiti/prisma/generated/zod/modelSchema/EnvelopeItemSchema';
import { z } from 'zod';
import { zfd } from 'zod-form-data';

import { zfdFile, zodFormData } from '../../utils/zod-form-data';

export const ZCreateEnvelopeItemsPayloadSchema = z.object({
  envelopeId: z.string(),
  // data: z.object() // Currently not used.
});

export const ZCreateEnvelopeItemsRequestSchema = zodFormData({
  payload: zfd.json(ZCreateEnvelopeItemsPayloadSchema),
  files: zfd.repeatableOfType(zfdFile()),
});

export const ZCreateEnvelopeItemsResponseSchema = z.object({
  data: EnvelopeItemSchema.pick({
    id: true,
    title: true,
    envelopeId: true,
    order: true,
    documentDataId: true,
  }).array(),
});

export type TCreateEnvelopeItemsPayload = z.infer<typeof ZCreateEnvelopeItemsPayloadSchema>;
export type TCreateEnvelopeItemsRequest = z.infer<typeof ZCreateEnvelopeItemsRequestSchema>;
export type TCreateEnvelopeItemsResponse = z.infer<typeof ZCreateEnvelopeItemsResponseSchema>;
