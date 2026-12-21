import { db } from '@graffiti/db';
import { teamMonthlyStats, recipients } from '@graffiti/db/schema';
import { eq, sql } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import type { RequestMetadata } from '../../universal/extract-request-metadata';
import { generateDatabaseId } from '../../universal/id';
import { currentMonthlyPeriod } from '../../universal/monthly-period';
import { logger } from '../../utils/logger';
import { reportSenderRateLimit } from '../rate-limit/rate-limits';
import { disableReportedSender } from '../user/disable-reported-sender';

export type ReportSenderByTokenOptions = {
  token: string;
  requestMetadata: RequestMetadata;
};

/**
 * A recipient reports the sender of their document as spam, from the link in their email: counts the report for the
 * sender's team and disables the sender. A repeat report from the same IP is accepted and ignored.
 */
export const reportSenderByToken = async ({ token, requestMetadata }: ReportSenderByTokenOptions) => {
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

  // Keeps an accidental double report from counting twice.
  const rateLimitResult = await reportSenderRateLimit.check({
    ip: requestMetadata.ipAddress ?? 'unknown',
    identifier: `${recipient.envelopeId}:${recipient.id}`,
  });

  if (rateLimitResult.isLimited) {
    return;
  }

  const period = currentMonthlyPeriod();
  const teamId = recipient.envelope.team.id;

  // Incrementing the stat is a non-critical side effect; fail soft so a transient
  // DB error never turns reporting into a user-facing error.
  await db
    .insert(teamMonthlyStats)
    .values({
      id: generateDatabaseId('team_monthly_stat'),
      teamId,
      period,
      emailReports: 1,
    })
    .onConflictDoUpdate({
      target: [teamMonthlyStats.teamId, teamMonthlyStats.period],
      set: {
        emailReports: sql`${teamMonthlyStats.emailReports} + 1`,
      },
    })
    .catch((error: unknown) => {
      logger.error({
        msg: 'Failed to increment team emailReports stat',
        error,
      });
    });

  logger.info({
    msg: `Email reported. Recipient: ${recipient.id}. Envelope: ${recipient.envelopeId}.`,
  });

  // Fail soft so the recipient still sees their report as accepted.
  await disableReportedSender({ envelopeId: recipient.envelopeId }).catch((error: unknown) => {
    logger.error({
      msg: 'Failed to disable reported sender',
      envelopeId: recipient.envelopeId,
      error,
    });
  });
};
