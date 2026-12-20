import { db } from '@graffiti/db';
import { envelopeItems } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { UNSAFE_replaceEnvelopeItemPdf } from '@graffiti/lib/server-only/envelope-item/replace-envelope-item-pdf';
import { assertEnvelopeMutable } from '@graffiti/lib/server-only/envelope/assert-envelope-mutable';
import { getEnvelopeWhere } from '@graffiti/lib/server-only/envelope/get-envelope-by-id';
import { getEnvelopeItemPermissions } from '@graffiti/lib/utils/envelope';
import { asc } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import {
  ZReplaceEnvelopeItemPdfRequestSchema,
  ZReplaceEnvelopeItemPdfResponseSchema,
} from './replace-envelope-item-pdf.types';

/**
 * Keep this internal for the envelope editor.
 *
 * If we want to make this public then create a separate one that only allows
 * the PDF to be replaced & doesn't return deleted fields, etc.
 */
export const replaceEnvelopeItemPdfRoute = authenticatedProcedure
  .input(ZReplaceEnvelopeItemPdfRequestSchema)
  .output(ZReplaceEnvelopeItemPdfResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { user, teamId, metadata } = ctx;
    const { payload, file } = input;
    const { envelopeId, envelopeItemId, title } = payload;

    ctx.logger.info({
      input: {
        envelopeId,
        envelopeItemId,
      },
    });

    const { envelopeWhere } = await getEnvelopeWhere({
      id: {
        type: 'envelopeId',
        id: envelopeId,
      },
      type: null,
      userId: user.id,
      teamId,
    });

    const envelope = await db.query.envelopes.findFirst({
      where: envelopeWhere,
      with: {
        recipients: true,
        envelopeItems: {
          orderBy: asc(envelopeItems.order),
        },
      },
    });

    if (!envelope) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Envelope not found',
      });
    }

    await assertEnvelopeMutable(envelope);

    if (envelope.internalVersion !== 2) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: 'PDF replacement is only supported for version 2 envelopes',
      });
    }

    const { canFileBeChanged } = getEnvelopeItemPermissions(envelope, envelope.recipients);

    if (!canFileBeChanged) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: 'Envelope item is not editable',
      });
    }

    const envelopeItem = envelope.envelopeItems.find((item) => item.id === envelopeItemId);

    if (!envelopeItem) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Envelope item not found',
      });
    }

    const { updatedItem, fields, contents } = await UNSAFE_replaceEnvelopeItemPdf({
      envelope,
      recipients: envelope.recipients,
      envelopeItemId,
      oldDocumentDataId: envelopeItem.documentDataId,
      data: {
        file,
        title,
      },
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      apiRequestMetadata: metadata,
    });

    return {
      data: updatedItem,
      fields,
      contents,
    };
  });
