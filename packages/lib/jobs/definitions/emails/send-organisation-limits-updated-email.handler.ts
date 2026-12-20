import { db } from '@graffiti/db';
import { organisations } from '@graffiti/db/schema';
import OrganisationLimitsUpdatedEmailTemplate, {
  ORGANISATION_LIMITS_UPDATED_SUBJECT,
} from '@graffiti/email/templates/organisation-limits-updated';
import { eq } from 'drizzle-orm';
import { createElement } from 'react';
import { AppError, AppErrorCode } from '../../../errors/app-error';

import { NEXT_PUBLIC_WEBAPP_URL } from '../../../constants/app';
import { getEmailContext } from '../../../server-only/email/get-email-context';
import { renderEmail } from '../../../utils/render-email';
import type { JobRunIO } from '../../client/_internal/job';
import type { TSendOrganisationLimitsUpdatedEmailJobDefinition } from './send-organisation-limits-updated-email';

export const run = async ({
  payload,
  io,
}: {
  payload: TSendOrganisationLimitsUpdatedEmailJobDefinition;
  io: JobRunIO;
}) => {
  const organisation = await db.query.organisations.findFirst({
    where: eq(organisations.id, payload.organisationId),
    columns: {
      id: true,
      name: true,
    },
    with: {
      owner: {
        columns: {
          email: true,
        },
      },
    },
  });

  if (!organisation) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Organisation not found' });
  }

  const { branding, senderEmail, emailTransport } = await getEmailContext({
    emailType: 'INTERNAL',
    source: {
      type: 'organisation',
      organisationId: organisation.id,
    },
  });

  await io.runTask('send-organisation-limits-updated-email', async () => {
    const emailContent = createElement(OrganisationLimitsUpdatedEmailTemplate, {
      assetBaseUrl: NEXT_PUBLIC_WEBAPP_URL(),
      organisationName: organisation.name,
    });

    const [html, text] = await Promise.all([
      renderEmail(emailContent, { branding }),
      renderEmail(emailContent, { branding, plainText: true }),
    ]);

    await emailTransport.sendMail({
      to: organisation.owner.email,
      from: senderEmail,
      subject: ORGANISATION_LIMITS_UPDATED_SUBJECT,
      html,
      text,
    });
  });
};
