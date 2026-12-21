import { findAttachmentsByToken } from '@graffiti/lib/server-only/envelope-attachment/find-attachments-by-token';

import { maybeAuthenticatedProcedure } from '../../trpc';
import { ZFindAttachmentsRequestSchema, ZFindAttachmentsResponseSchema } from './find-attachments.types';

/**
 * A recipient's view of an envelope's attachments, by signing token. Signed-in users read them through fate's
 * `Envelope.attachments`.
 */
export const findAttachmentsRoute = maybeAuthenticatedProcedure
  .input(ZFindAttachmentsRequestSchema)
  .output(ZFindAttachmentsResponseSchema)
  .query(async ({ input, ctx }) => {
    const { envelopeId, token } = input;

    ctx.logger.info({
      input: { envelopeId },
    });

    const data = await findAttachmentsByToken({ envelopeId, token });

    return {
      data,
    };
  });
