import { db } from '@graffiti/db';
import { organisations } from '@graffiti/db/schema';
import { organisationMonthlyStats } from '@graffiti/db/schema';
import { sendMail } from '@graffiti/email/mailer';
import { OrganisationLimitAlertEmailTemplate } from '@graffiti/email/templates/organisation-limit-alert';
import { eq } from 'drizzle-orm';
import { createElement } from 'react';
import { getAppUrl } from '../../../constants/app';
import { AppError, AppErrorCode } from '../../../errors/app-error';
import { getEmailContext } from '../../../server-only/email/get-email-context';
import { INTERNAL_CLAIM_ID } from '../../../types/subscription';
import type { JobRunIO } from '../../client/_internal/job';
import { isOrganisationManager } from '../_organisation-managers';
import type { TSendOrganisationLimitAlertEmailJobDefinition } from './send-organisation-limit-alert-email';

export const run = async ({
  payload,
  io,
}: {
  payload: TSendOrganisationLimitAlertEmailJobDefinition;
  io: JobRunIO;
}) => {
  const organisation = await db.query.organisations.findFirst({
    where: eq(organisations.id, payload.organisationId),
    with: {
      organisationClaim: true,
      monthlyStats: {
        where: eq(organisationMonthlyStats.period, payload.period),
        columns: {
          documentCount: true,
          emailCount: true,
          apiCount: true,
        },
      },
      members: {
        where: (members) => isOrganisationManager(members.id),
        with: {
          user: {
            columns: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
      },
    },
  });

  if (!organisation) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Organisation not found' });
  }

  const { branding } = await getEmailContext({
    emailType: 'INTERNAL',
    source: {
      type: 'organisation',
      organisationId: organisation.id,
    },
  });

  // Do not send emails for "free" claims.
  if (organisation.organisationClaim.originalSubscriptionClaimId === INTERNAL_CLAIM_ID.FREE) {
    io.logger.info({
      msg: 'Skipping organisation limit alert email for "free" claim',
      organisationId: organisation.id,
    });

    return;
  }

  const memberSubject =
    payload.kind === 'quotaNearing' ? 'Approaching Your Plan Limits' : 'Organisation Review Required';

  for (const member of organisation.members) {
    await io.runTask(`send-organisation-limit-alert-email-${member.id}`, async () => {
      const emailContent = createElement(OrganisationLimitAlertEmailTemplate, {
        assetBaseUrl: getAppUrl(),
        organisationName: organisation.name,
        counter: payload.counter,
        kind: payload.kind,
        period: payload.period,
      });

      await sendMail({
        to: member.user.email,
        subject: memberSubject,
        react: emailContent,
        branding,
      });
    });
  }
};
