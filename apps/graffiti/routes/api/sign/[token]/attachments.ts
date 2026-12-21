import { findAttachmentsByToken } from '@graffiti/lib/server-only/envelope-attachment/find-attachments-by-token';
import {
  ZAttachmentsByTokenResponseSchema,
  ZEnvelopeIdQuerySchema,
} from '@graffiti/lib/types/signing/recipient-signing';

import { defineSignTokenHandler } from '~/server/signing/sign-token-route';

/**
 * The attachments of the recipient's document: `?envelopeId=`. Answers `{ data }`. Signed-in users read them through
 * fate's `Envelope.attachments`.
 */
export const GET = defineSignTokenHandler(ZEnvelopeIdQuerySchema, async ({ token, input }) =>
  ZAttachmentsByTokenResponseSchema.parse({
    data: await findAttachmentsByToken({
      envelopeId: input.envelopeId,
      token,
    }),
  }),
);
