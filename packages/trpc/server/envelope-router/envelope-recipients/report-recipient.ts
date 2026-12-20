import { db } from '@graffiti/db';
import { organisationMonthlyStats, recipients } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { reportSenderRateLimit } from '@graffiti/lib/server-only/rate-limit/rate-limits';
import { disableReportedSender } from '@graffiti/lib/server-only/user/disable-reported-sender';
import { generateDatabaseId } from '@graffiti/lib/universal/id';
import { currentMonthlyPeriod } from '@graffiti/lib/universal/monthly-period';
import { eq, sql } from 'drizzle-orm';
import { procedure } from '../../trpc';
import { ZReportRecipientRequestSchema, ZReportRecipientResponseSchema } from './report-recipient.types';

/**
 * NOTE: THIS IS A PUBLIC (UNAUTHENTICATED) PROCEDURE.
 * Recipients report a sender directly from a link in their email, so no session or
 * API token is required.
 */
export const reportRecipientRoute = procedure
  .input(ZReportRecipientRequestSchema)
  .output(ZReportRecipientResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { token } = input;

    if (!token) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: 'Token is required',
      });
    }

    const { ipAddress } = ctx.metadata.requestMetadata;

    const recipient = await db.query.recipients.findFirst({
      where: eq(recipients.token, token),
      columns: {
        id: true,
        envelopeId: true,
      },
      with: {
        envelope: {
          columns: {},
          with: {
            team: {
              columns: {
                id: true,
                organisationId: true,
              },
            },
          },
        },
      },
    });

    if (!recipient) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Recipient could not be found',
      });
    }

    // Rate limit to ensure we aren't double reporting by accident.
    const rateLimitResult = await reportSenderRateLimit.check({
      ip: ipAddress ?? 'unknown',
      identifier: `${recipient.envelopeId}:${recipient.id}`,
    });

    if (rateLimitResult.isLimited) {
      return;
    }

    const period = currentMonthlyPeriod();
    const { organisationId } = recipient.envelope.team;

    // Incrementing the stat is a non-critical side effect; fail soft so a transient
    // DB error never turns reporting into a user-facing error.
    await db
      .insert(organisationMonthlyStats)
      .values({
        id: generateDatabaseId('org_monthly_stat'),
        organisationId,
        period,
        emailReports: 1,
      })
      .onConflictDoUpdate({
        target: [organisationMonthlyStats.organisationId, organisationMonthlyStats.period],
        set: {
          emailReports: sql`${organisationMonthlyStats.emailReports} + 1`,
        },
      })
      .catch((error: unknown) => {
        ctx.logger.error({
          msg: 'Failed to increment organisation emailReports stat',
          error,
        });
      });

    ctx.logger.info({
      msg: `Email reported. Recipient: ${recipient.id}. Envelope: ${recipient.envelopeId}.`,
    });

    // Fail soft so the recipient still sees their report as accepted.
    await disableReportedSender({ envelopeId: recipient.envelopeId }).catch((error: unknown) => {
      ctx.logger.error({
        msg: 'Failed to disable reported sender',
        envelopeId: recipient.envelopeId,
        error,
      });
    });
  });
