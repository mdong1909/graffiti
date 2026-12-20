import { db } from '@graffiti/db';
import { organisations } from '@graffiti/db/schema';
import { users } from '@graffiti/db/schema';
import OrganisationLeaveEmailTemplate from '@graffiti/email/templates/organisation-leave';
import { eq } from 'drizzle-orm';
import { createElement } from 'react';
import { AppError, AppErrorCode } from '../../../errors/app-error';
import { isOrganisationManager } from '../_organisation-managers';

import { NEXT_PUBLIC_WEBAPP_URL } from '../../../constants/app';
import { getEmailContext } from '../../../server-only/email/get-email-context';
import { renderEmail } from '../../../utils/render-email';
import type { JobRunIO } from '../../client/_internal/job';
import type { TSendOrganisationMemberLeftEmailJobDefinition } from './send-organisation-member-left-email';

export const run = async ({
  payload,
  io,
}: {
  payload: TSendOrganisationMemberLeftEmailJobDefinition;
  io: JobRunIO;
}) => {
  const organisation = await db.query.organisations.findFirst({
    where: eq(organisations.id, payload.organisationId),
    with: {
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

  const oldMember = await db.query.users.findFirst({
    where: eq(users.id, payload.memberUserId),
    columns: {
      id: true,
      email: true,
      name: true,
    },
  });

  if (!oldMember) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'User not found' });
  }

  const { branding, senderEmail, emailTransport } = await getEmailContext({
    emailType: 'INTERNAL',
    source: {
      type: 'organisation',
      organisationId: organisation.id,
    },
  });

  for (const member of organisation.members) {
    if (member.userId === oldMember.id) {
      continue;
    }

    await io.runTask(`send-organisation-member-left-email--${oldMember.id}_${member.id}`, async () => {
      const emailContent = createElement(OrganisationLeaveEmailTemplate, {
        assetBaseUrl: NEXT_PUBLIC_WEBAPP_URL(),
        baseUrl: NEXT_PUBLIC_WEBAPP_URL(),
        memberName: oldMember.name || '',
        memberEmail: oldMember.email,
        organisationName: organisation.name,
        organisationUrl: organisation.url,
      });

      const [html, text] = await Promise.all([
        renderEmail(emailContent, {
          branding,
        }),
        renderEmail(emailContent, {
          branding,
          plainText: true,
        }),
      ]);

      await emailTransport.sendMail({
        to: member.user.email,
        from: senderEmail,
        subject: 'A member has left your organisation',
        html,
        text,
      });
    });
  }
};
