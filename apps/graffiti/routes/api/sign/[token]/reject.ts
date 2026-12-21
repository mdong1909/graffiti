import { rejectDocumentWithToken } from '@graffiti/lib/server-only/document/reject-document-with-token';
import { ZRejectDocumentWithTokenRequestSchema } from '@graffiti/lib/types/signing/recipient-signing';

import { defineSignTokenHandler } from '~/server/signing/sign-token-route';

export const POST = defineSignTokenHandler(
  ZRejectDocumentWithTokenRequestSchema,
  async ({ token, input, requestMetadata }) => {
    await rejectDocumentWithToken({
      token,
      id: {
        type: 'envelopeId',
        id: input.envelopeId,
      },
      reason: input.reason,
      requestMetadata,
    });
  },
);
