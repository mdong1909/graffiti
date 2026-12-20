import { AppError } from '@graffiti/lib/errors/app-error';
import { removeSignedFieldWithToken } from '@graffiti/lib/server-only/field/remove-signed-field-with-token';
import { signFieldWithToken } from '@graffiti/lib/server-only/field/sign-field-with-token';

import { logger } from '@graffiti/lib/utils/logger';
import { procedure, router } from '../trpc';
import { ZRemovedSignedFieldWithTokenMutationSchema, ZSignFieldWithTokenMutationSchema } from './schema';

export const fieldRouter = router({
  /**
   * @private
   */
  signFieldWithToken: procedure.input(ZSignFieldWithTokenMutationSchema).mutation(async ({ input, ctx }) => {
    try {
      const { token, fieldId, value, isBase64, authOptions } = input;

      ctx.logger.info({
        input: {
          fieldId,
        },
      });

      return await signFieldWithToken({
        token,
        fieldId,
        value: value ?? '',
        isBase64,
        userId: ctx.user?.id,
        authOptions,
        requestMetadata: ctx.metadata.requestMetadata,
      });
    } catch (error) {
      // Log the error for debugging purposes.
      ctx.logger.error({
        message: 'Error signing field with token',
        error: error instanceof AppError ? `[${error.code}]: ${error.message}` : String(error),
      });

      // Raw console.log incase we're somehow deailing with a funky error object that doesn't serialize well.
      logger.info({ err: error }, 'Error signing field with token');

      // Rethrow the error so that the client receives the appropriate error response.
      throw error;
    }
  }),

  /**
   * @private
   */
  removeSignedFieldWithToken: procedure
    .input(ZRemovedSignedFieldWithTokenMutationSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { token, fieldId } = input;

        ctx.logger.info({
          input: {
            fieldId,
          },
        });

        return await removeSignedFieldWithToken({
          token,
          fieldId,
          requestMetadata: ctx.metadata.requestMetadata,
        });
      } catch (error) {
        // Log the error for debugging purposes.
        ctx.logger.error({
          message: 'Error removing signed field with token',
          error: error instanceof AppError ? `[${error.code}]: ${error.message}` : String(error),
        });

        logger.info({ err: error }, 'Error removing signed field with token');

        // Rethrow the error so that the client receives the appropriate error response.
        throw error;
      }
    }),
});
