import { db } from '@graffiti/db';
import { envelopeItems } from '@graffiti/db/schema';
import { getDocumentUploadSizeLimit } from '@graffiti/lib/constants/app';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { UNSAFE_replaceEnvelopeItemPdf } from '@graffiti/lib/server-only/envelope-item/replace-envelope-item-pdf';
import { assertEnvelopeMutable } from '@graffiti/lib/server-only/envelope/assert-envelope-mutable';
import { getEnvelopeWhere } from '@graffiti/lib/server-only/envelope/get-envelope-by-id';
import { apiFateRateLimit } from '@graffiti/lib/server-only/rate-limit/rate-limits';
import { ZDocumentTitleSchema } from '@graffiti/lib/types/envelope/envelope-schema';
import { megabytesToBytes } from '@graffiti/lib/universal/unit-convertions';
import { getEnvelopeItemPermissions } from '@graffiti/lib/utils/envelope';
import { asc } from 'drizzle-orm';
import { defineHandler } from 'void';

import { appErrorResponse } from '~/server/envelope/app-error-response';
import { requireRouteSession } from '~/server/envelope/route-session';
import { parseUploadFile, parseUploadTeamId, readUploadForm } from '~/server/envelope/upload-form';
import { rateLimitMiddleware } from '~/server/rate-limit';

/**
 * Replaces an envelope item's PDF from a multipart upload: `teamId`, the PDF as `file` and an optional new `title`.
 * Answers `{ data, fields, contents }` (`fields` and `contents` only when the replacement changed them), or
 * `{ appError }`.
 */
export const POST = defineHandler(rateLimitMiddleware(apiFateRateLimit), async (c) => {
  try {
    const { user, metadata } = requireRouteSession();
    const form = await readUploadForm(c.req);
    const teamId = parseUploadTeamId(form);
    const file = parseUploadFile(
      form,
      megabytesToBytes(getDocumentUploadSizeLimit()),
      `File cannot be larger than ${getDocumentUploadSizeLimit()}MB`,
    );
    const title = parseTitle(form.get('title'));

    const envelopeId = c.req.param('envelopeId') ?? '';
    const envelopeItemId = c.req.param('envelopeItemId') ?? '';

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

    return c.json({
      data: updatedItem,
      fields,
      contents,
    });
  } catch (error) {
    return appErrorResponse(c, error);
  }
});

const parseTitle = (value: FormDataEntryValue | null): string | undefined => {
  if (value === null) {
    return undefined;
  }

  const title = ZDocumentTitleSchema.safeParse(value);

  if (!title.success) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: title.error.message,
    });
  }

  return title.data;
};
