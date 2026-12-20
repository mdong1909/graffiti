import { EnvelopeType } from '@graffiti/db/enums';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { setFieldsForDocument } from '@graffiti/lib/server-only/field/set-fields-for-document';

import { authenticatedProcedure } from '../trpc';
import { ZSetEnvelopeFieldsRequestSchema, ZSetEnvelopeFieldsResponseSchema } from './set-envelope-fields.types';

// Note: This is intended to always be an internal route.
export const setEnvelopeFieldsRoute = authenticatedProcedure
  .input(ZSetEnvelopeFieldsRequestSchema)
  .output(ZSetEnvelopeFieldsResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { teamId } = ctx;
    const { envelopeId, envelopeType, fields } = input;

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

    const result = await setFieldsForDocument({
      userId: ctx.user.id,
      teamId,
      id: {
        type: 'envelopeId',
        id: envelopeId,
      },
      fields: fields.map((field) => ({
        ...field,
        pageNumber: field.page,
        pageX: field.positionX,
        pageY: field.positionY,
        pageWidth: field.width,
        pageHeight: field.height,
      })),
      requestMetadata: ctx.metadata,
    });

    return {
      data: result.fields.map((field) => ({
        ...field,
        formId: field.formId,
      })),
    };
  });
