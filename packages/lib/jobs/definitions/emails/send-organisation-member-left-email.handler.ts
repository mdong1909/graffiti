import OrganisationLeaveEmailTemplate from '@documenso/email/templates/organisation-leave';
import { prisma } from '@documenso/prisma';
import { createElement } from 'react';

import { NEXT_PUBLIC_WEBAPP_URL } from '../../../constants/app';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '../../../constants/organisations';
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
  const organisation = await prisma.organisation.findFirstOrThrow({
    where: {
      id: payload.organisationId,
    },
    include: {
      members: {
        where: {
          organisationGroupMembers: {
            some: {
              group: {
                organisationRole: {
                  in: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
                },
              },
            },
          },
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
      },
    },
  });

  const oldMember = await prisma.user.findFirstOrThrow({
    where: {
      id: payload.memberUserId,
    },
    select: {
      id: true,
      email: true,
      name: true,
    },
  });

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
