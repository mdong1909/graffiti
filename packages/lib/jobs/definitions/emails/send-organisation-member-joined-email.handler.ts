import { db } from '@graffiti/db';
import { organisations } from '@graffiti/db/schema';
import { organisationMembers } from '@graffiti/db/schema';
import OrganisationJoinEmailTemplate from '@graffiti/email/templates/organisation-join';
import { eq } from 'drizzle-orm';
import { and } from 'drizzle-orm';
import { createElement } from 'react';
import { AppError, AppErrorCode } from '../../../errors/app-error';
import { isOrganisationManager } from '../_organisation-managers';

import { NEXT_PUBLIC_WEBAPP_URL } from '../../../constants/app';
import { getEmailContext } from '../../../server-only/email/get-email-context';
import { renderEmail } from '../../../utils/render-email';
import type { JobRunIO } from '../../client/_internal/job';
import type { TSendOrganisationMemberJoinedEmailJobDefinition } from './send-organisation-member-joined-email';

export const run = async ({
  payload,
  io,
}: {
  payload: TSendOrganisationMemberJoinedEmailJobDefinition;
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

  const invitedMember = await db.query.organisationMembers.findFirst({
    where: and(
      eq(organisationMembers.userId, payload.memberUserId),
      eq(organisationMembers.organisationId, payload.organisationId),
    ),
    with: {
      user: {
        columns: {
          id: true,
          email: true,
          name: true,
        },
      },
    },
  });

  if (!invitedMember) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Organisation member not found' });
  }

  const { branding, senderEmail, emailTransport } = await getEmailContext({
    emailType: 'INTERNAL',
    source: {
      type: 'organisation',
      organisationId: organisation.id,
    },
  });

  for (const member of organisation.members) {
    if (member.id === invitedMember.id) {
      continue;
    }

    await io.runTask(`send-organisation-member-joined-email--${invitedMember.id}_${member.id}`, async () => {
      const emailContent = createElement(OrganisationJoinEmailTemplate, {
        assetBaseUrl: NEXT_PUBLIC_WEBAPP_URL(),
        baseUrl: NEXT_PUBLIC_WEBAPP_URL(),
        memberName: invitedMember.user.name || '',
        memberEmail: invitedMember.user.email,
        organisationName: organisation.name,
        organisationUrl: organisation.url,
      });

      // !: Replace with the actual language of the recipient later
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
        subject: 'A new member has joined your organisation',
        html,
        text,
      });
    });
  }
};
