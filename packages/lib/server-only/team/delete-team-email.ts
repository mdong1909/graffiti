import { db } from '@graffiti/db';
import { teamEmails } from '@graffiti/db/schema';
import { TeamEmailRemovedTemplate } from '@graffiti/email/templates/team-email-removed';
import { NEXT_PUBLIC_WEBAPP_URL } from '@graffiti/lib/constants/app';
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/teams';
import { and, eq, exists, or } from 'drizzle-orm';
import { createElement } from 'react';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { env } from '../../utils/env';
import { renderEmail } from '../../utils/render-email';
import { getEmailContext } from '../email/get-email-context';
import { buildTeamAccessCondition } from './team-access';

export type DeleteTeamEmailOptions = {
  userId: number;
  userEmail: string;
  teamId: number;
};

/**
 * Delete a team email.
 *
 * The user must either be part of the team with the required permissions, or the owner of the email.
 */
export const deleteTeamEmail = async ({ userId, userEmail, teamId }: DeleteTeamEmailOptions) => {
  const { branding, senderEmail, emailTransport } = await getEmailContext({
    emailType: 'INTERNAL',
    source: {
      type: 'team',
      teamId,
    },
  });

  const team = await db.query.teams.findFirst({
    where: (team) =>
      or(
        buildTeamAccessCondition(team, {
          teamId,
          userId,
          roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_TEAM'],
        }),
        and(
          eq(team.id, teamId),
          exists(
            db
              .select({ teamId: teamEmails.teamId })
              .from(teamEmails)
              .where(and(eq(teamEmails.teamId, team.id), eq(teamEmails.email, userEmail))),
          ),
        ),
      ),
    with: {
      teamEmail: true,
      organisation: {
        columns: {},
        with: {
          owner: {
            columns: {
              name: true,
              email: true,
            },
          },
        },
      },
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Team not found',
    });
  }

  await db.delete(teamEmails).where(eq(teamEmails.teamId, teamId));

  try {
    const assetBaseUrl = env('NEXT_PUBLIC_WEBAPP_URL') || 'http://localhost:3000';

    const template = createElement(TeamEmailRemovedTemplate, {
      assetBaseUrl,
      baseUrl: NEXT_PUBLIC_WEBAPP_URL(),
      teamEmail: team.teamEmail?.email ?? '',
      teamName: team.name,
      teamUrl: team.url,
    });

    const [html, text] = await Promise.all([
      renderEmail(template, { branding }),
      renderEmail(template, { branding, plainText: true }),
    ]);

    await emailTransport.sendMail({
      to: {
        address: team.organisation.owner.email,
        name: team.organisation.owner.name ?? '',
      },
      from: senderEmail,
      subject: `Team email has been revoked for ${team.name}`,
      html,
      text,
    });
  } catch {
    // Todo: Teams - Alert us.
    // We don't want to prevent a user from revoking access because an email could not be sent.
  }
};
