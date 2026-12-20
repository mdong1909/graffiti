import { ZDetectedRecipientSchema } from '@graffiti/lib/server-only/ai/envelope/detect-recipients/schema';
import { ZPageImageMetaSchema } from '@graffiti/lib/server-only/ai/page-images';
import { z } from 'zod';

export const ZDetectRecipientsRequestSchema = z.object({
  envelopeId: z.string().min(1).describe('The ID of the envelope to detect recipients from.'),
  teamId: z.number().describe('The ID of the team the envelope belongs to.'),
  pages: z
    .array(ZPageImageMetaSchema)
    .min(1)
    .describe('Describes the page images sent alongside this payload, in order.'),
});

export type TDetectRecipientsRequest = z.infer<typeof ZDetectRecipientsRequestSchema>;

export const ZDetectRecipientsResponseSchema = z.object({
  recipients: z.array(ZDetectedRecipientSchema),
});

export type TDetectRecipientsResponse = z.infer<typeof ZDetectRecipientsResponseSchema>;
