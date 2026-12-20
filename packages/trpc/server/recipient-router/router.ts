import { db } from '@graffiti/db';
import { EnvelopeType } from '@graffiti/db/enums';
import { recipients } from '@graffiti/db/schema';
import { prepareCscRecipientSigning } from '@graffiti/ee/server-only/signing/csc/prepare-recipient-signing';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { assertRecipientAccess2FA } from '@graffiti/lib/server-only/document/assert-recipient-access-2fa';
import { completeDocumentWithToken } from '@graffiti/lib/server-only/document/complete-document-with-token';
import { rejectDocumentWithToken } from '@graffiti/lib/server-only/document/reject-document-with-token';
import { assertSenderNotDisabled } from '@graffiti/lib/server-only/user/assert-user-not-disabled';
import { isTspEnvelope } from '@graffiti/lib/types/signature-level';
import { mapDocumentIdToSecondaryId } from '@graffiti/lib/utils/envelope';
import { logger } from '@graffiti/lib/utils/logger';
import { and, eq, exists } from 'drizzle-orm';

import { procedure, router } from '../trpc';
import { findRecipientSuggestionsRoute } from './find-recipient-suggestions';
import {
  ZCompleteDocumentWithTokenMutationSchema,
  ZCompleteDocumentWithTokenResponseSchema,
  ZRejectDocumentWithTokenMutationSchema,
} from './schema';

export const recipientRouter = router({
  suggestions: {
    find: findRecipientSuggestionsRoute,
  },

  /**
   * @private
   */
  completeDocumentWithToken: procedure
    .input(ZCompleteDocumentWithTokenMutationSchema)
    .output(ZCompleteDocumentWithTokenResponseSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { token, documentId, accessAuthOptions, nextSigner, recipientOverride } = input;

        ctx.logger.info({
          input: {
            documentId,
          },
        });

        // Branch on TSP envelopes before any SES side effects: TSP recipients
        // can't complete via this route — they go through the CSC sync sign
        // flow (`enterprise.csc.signEnvelope`). This route returns the redirect URL
        // for the credential-scope OAuth round-trip.
        const envelope = await db.query.envelopes.findFirst({
          where: (envelope) =>
            and(
              eq(envelope.type, EnvelopeType.DOCUMENT),
              eq(envelope.secondaryId, mapDocumentIdToSecondaryId(documentId)),
              exists(
                db
                  .select({ id: recipients.id })
                  .from(recipients)
                  .where(and(eq(recipients.envelopeId, envelope.id), eq(recipients.token, token))),
              ),
            ),
          columns: {
            id: true,
            authOptions: true,
            signatureLevel: true,
            internalVersion: true,
            userId: true,
          },
          with: {
            recipients: {
              where: (recipient, { eq }) => eq(recipient.token, token),
            },
          },
        });

        // The most common cause is a stale signing page: the document was
        // deleted, or the recipient was removed, after the link was opened.
        // Surface a NOT_FOUND instead of leaking a missing-row error as a 500.
        if (!envelope) {
          throw new AppError(AppErrorCode.NOT_FOUND, {
            message: 'Document not found for the provided signing token',
            statusCode: 404,
          });
        }

        // Checked here as well as inside `completeDocumentWithToken` so the
        // TSP branch below is covered.
        await assertSenderNotDisabled({ userId: envelope.userId });

        if (isTspEnvelope(envelope)) {
          // The CSC flow signs outside `completeDocumentWithToken`, so check the access 2FA here.
          await assertRecipientAccess2FA({
            envelope,
            recipient: envelope.recipients[0],
            accessAuthOptions,
            userId: ctx.user?.id,
            requestMetadata: ctx.metadata.requestMetadata,
          });

          return await prepareCscRecipientSigning({
            recipientToken: token,
            requestMetadata: ctx.metadata.requestMetadata,
          });
        }

        await completeDocumentWithToken({
          token,
          id: {
            type: 'documentId',
            id: documentId,
          },
          accessAuthOptions,
          nextSigner,
          recipientOverride,
          userId: ctx.user?.id,
          requestMetadata: ctx.metadata.requestMetadata,
        });

        return { status: 'SIGNED' as const };
      } catch (error) {
        // Resolve retried, stale or concurrent duplicate completion requests
        // idempotently so the client routes the user to the completed page
        // instead of surfacing an error for a document that is signed.
        if (error instanceof AppError && error.code === AppErrorCode.RECIPIENT_ALREADY_SIGNED) {
          ctx.logger.info({
            message: 'Recipient attempted to complete a document they have already signed',
          });

          return { status: 'ALREADY_SIGNED' as const };
        }

        // Log the error for debugging purposes.
        ctx.logger.error({
          message: 'Error completing document with token',
          error: error instanceof AppError ? `[${error.code}]: ${error.message}` : String(error),
        });

        // Raw console.log incase we're somehow dealing with a funky error object that doesn't serialize well.
        logger.info({ err: error }, 'Error completing document with token');

        // Rethrow the error so that the client receives the appropriate error response.
        throw error;
      }
    }),

  /**
   * @private
   */
  rejectDocumentWithToken: procedure.input(ZRejectDocumentWithTokenMutationSchema).mutation(async ({ input, ctx }) => {
    const { token, documentId, reason } = input;

    ctx.logger.info({
      input: {
        documentId,
      },
    });

    return await rejectDocumentWithToken({
      token,
      id: {
        type: 'documentId',
        id: documentId,
      },
      reason,
      requestMetadata: ctx.metadata.requestMetadata,
    });
  }),
});
