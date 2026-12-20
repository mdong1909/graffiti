import { EnvelopeType } from '@graffiti/db/enums';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { setDocumentRecipients } from '@graffiti/lib/server-only/recipient/set-document-recipients';

import { authenticatedProcedure } from '../trpc';
import {
  ZSetEnvelopeRecipientsRequestSchema,
  ZSetEnvelopeRecipientsResponseSchema,
} from './set-envelope-recipients.types';

export const setEnvelopeRecipientsRoute = authenticatedProcedure
  .input(ZSetEnvelopeRecipientsRequestSchema)
  .output(ZSetEnvelopeRecipientsResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { teamId } = ctx;
    const { envelopeId, envelopeType, recipients } = input;

    ctx.logger.info({
      input: {
        envelopeId,
      },
    });

    if (envelopeType !== EnvelopeType.DOCUMENT) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: 'Templates are not supported',
      });
    }

    const { recipients: data } = await setDocumentRecipients({
      userId: ctx.user.id,
      teamId,
      id: {
        type: 'envelopeId',
        id: envelopeId,
      },
      recipients,
      requestMetadata: ctx.metadata,
    });

    return {
      data,
    };
  });
