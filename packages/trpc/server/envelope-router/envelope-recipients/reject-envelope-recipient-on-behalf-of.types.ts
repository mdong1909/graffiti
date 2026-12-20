import { ZEnvelopeRecipientSchema } from '@graffiti/lib/types/recipient';
import { zEmail } from '@graffiti/lib/utils/zod';
import { z } from 'zod';

export const ZRejectEnvelopeRecipientOnBehalfOfRequestSchema = z.object({
  envelopeId: z.string().describe('The ID of the envelope the recipient belongs to.'),
  recipientId: z.number().describe('The ID of the recipient to reject the document on behalf of.'),
  reason: z.string().min(1).describe('The reason the recipient rejected the document.'),
  actAsEmail: zEmail()
    .optional()
    .describe('The email of the team member to attribute the rejection to. Defaults to the API user when omitted.'),
});

export const ZRejectEnvelopeRecipientOnBehalfOfResponseSchema = ZEnvelopeRecipientSchema;

export type TRejectEnvelopeRecipientOnBehalfOfRequest = z.infer<typeof ZRejectEnvelopeRecipientOnBehalfOfRequestSchema>;
export type TRejectEnvelopeRecipientOnBehalfOfResponse = z.infer<
  typeof ZRejectEnvelopeRecipientOnBehalfOfResponseSchema
>;
