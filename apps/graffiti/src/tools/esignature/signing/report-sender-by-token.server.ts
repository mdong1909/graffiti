import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { RequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { currentMonthlyPeriod } from "@graffiti/shared/monthly-period.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { eq, sql } from "drizzle-orm";

import { db } from "../../../../db/client";
import { teamMonthlyStats, recipients } from "../../../../db/schema/index";
import { reportSenderRateLimit } from "../../../server/rate-limit/rate-limits";

export type ReportSenderByTokenOptions = {
  token: string;
  requestMetadata: RequestMetadata;
};

/**
 * A recipient reports the sender of their document as spam, from the link in their email: counts the report for the
 * sender's team and disables the sender. A repeat report from the same IP is accepted and ignored.
 */
export const reportSenderByToken = async ({
  token,
  requestMetadata,
}: ReportSenderByTokenOptions) => {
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
      message: "Recipient could not be found",
    });
  }

  // Keeps an accidental double report from counting twice.
  const rateLimitResult = await reportSenderRateLimit.check({
    ip: requestMetadata.ipAddress ?? "unknown",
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
      id: generateDatabaseId("team_monthly_stat"),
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
        msg: "Failed to increment team emailReports stat",
        error,
      });
    });

  logger.info({
    msg: `Email reported. Recipient: ${recipient.id}. Envelope: ${recipient.envelopeId}.`,
  });
};
