import { db } from '@graffiti/db';
import { EnvelopeType } from '@graffiti/db/enums';
import { envelopes, recipients } from '@graffiti/db/schema';
import { TWO_FACTOR_EMAIL_EXPIRATION_MINUTES } from '@graffiti/lib/server-only/2fa/email/constants';
import { send2FATokenEmail } from '@graffiti/lib/server-only/2fa/email/send-2fa-token-email';
import { assertRateLimit } from '@graffiti/lib/server-only/rate-limit/rate-limit-middleware';
import { request2FAEmailRateLimit } from '@graffiti/lib/server-only/rate-limit/rate-limits';
import { DocumentAuth } from '@graffiti/lib/types/document-auth';
import { extractDocumentAuthMethods } from '@graffiti/lib/utils/document-auth';
import { TRPCError } from '@trpc/server';
import { and, eq, inArray } from 'drizzle-orm';
import { DateTime } from 'luxon';

import { logger } from '@graffiti/lib/utils/logger';
import { procedure } from '../trpc';
import {
  ZAccessAuthRequest2FAEmailRequestSchema,
  ZAccessAuthRequest2FAEmailResponseSchema,
} from './access-auth-request-2fa-email.types';

export const accessAuthRequest2FAEmailRoute = procedure
  .input(ZAccessAuthRequest2FAEmailRequestSchema)
  .output(ZAccessAuthRequest2FAEmailResponseSchema)
  .mutation(async ({ input, ctx }) => {
    try {
      const { token } = input;

      const rateLimitResult = await request2FAEmailRateLimit.check({
        ip: ctx.metadata.requestMetadata.ipAddress ?? 'unknown',
        identifier: token,
      });

      assertRateLimit(rateLimitResult);

      // Get document and recipient by token
      const envelope = await db.query.envelopes.findFirst({
        where: and(
          eq(envelopes.type, EnvelopeType.DOCUMENT),
          inArray(
            envelopes.id,
            db.select({ envelopeId: recipients.envelopeId }).from(recipients).where(eq(recipients.token, token)),
          ),
        ),
        with: {
          recipients: {
            where: eq(recipients.token, token),
          },
        },
      });

      if (!envelope) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Document not found',
        });
      }

      const [recipient] = envelope.recipients;

      const { derivedRecipientAccessAuth } = extractDocumentAuthMethods({
        documentAuth: envelope.authOptions,
        recipientAuth: recipient.authOptions,
      });

      if (!derivedRecipientAccessAuth.includes(DocumentAuth.TWO_FACTOR_AUTH)) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: '2FA is not required for this document',
        });
      }

      // if (user && recipient.email !== user.email) {
      //   throw new TRPCError({
      //     code: 'UNAUTHORIZED',
      //     message: 'User does not match recipient',
      //   });
      // }

      const expiresAt = DateTime.now().plus({ minutes: TWO_FACTOR_EMAIL_EXPIRATION_MINUTES });

      await send2FATokenEmail({
        token,
        envelopeId: envelope.id,
      });

      return {
        success: true,
        expiresAt: expiresAt.toJSDate(),
      };
    } catch (error) {
      logger.error({ err: error }, 'Error sending access auth 2FA email');

      if (error instanceof TRPCError) {
        throw error;
      }

      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to send 2FA email',
      });
    }
  });
