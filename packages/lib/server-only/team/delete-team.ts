import { db } from '@graffiti/db';
import { OrganisationGroupType } from '@graffiti/db/enums';
import {
  organisationGroupMembers,
  organisationGroups,
  organisationMembers,
  teamGroups,
  teams,
  users,
} from '@graffiti/db/schema';
import type { Team } from '@graffiti/db/types';
import { TeamDeleteEmailTemplate } from '@graffiti/email/templates/team-delete';
import { NEXT_PUBLIC_WEBAPP_URL } from '@graffiti/lib/constants/app';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { and, eq, notExists } from 'drizzle-orm';
import { createElement } from 'react';

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/teams';
import { jobs } from '../../jobs/client';
import { renderEmail } from '../../utils/render-email';
import { getEmailContext } from '../email/get-email-context';
import { buildTeamAccessCondition } from './team-access';

export type DeleteTeamOptions = {
  userId: number;
  teamId: number;
};

export const deleteTeam = async ({ userId, teamId }: DeleteTeamOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP['DELETE_TEAM'],
      }),
    with: {
      organisation: {
        columns: {},
        with: {
          organisationGlobalSettings: true,
        },
      },
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'You are not authorized to delete this team',
    });
  }

  const memberRows = await db
    .selectDistinct({
      id: users.id,
      name: users.name,
      email: users.email,
    })
    .from(teamGroups)
    .innerJoin(organisationGroupMembers, eq(organisationGroupMembers.groupId, teamGroups.organisationGroupId))
    .innerJoin(organisationMembers, eq(organisationMembers.id, organisationGroupMembers.organisationMemberId))
    .innerJoin(users, eq(users.id, organisationMembers.userId))
    .where(eq(teamGroups.teamId, teamId));

  const membersToNotify = memberRows.map((member) => ({
    id: member.id,
    name: member.name || '',
    email: member.email,
  }));

  await db.transaction(async (tx) => {
    await tx.delete(teams).where(eq(teams.id, teamId));

    // Purge all internal organisation groups that have no teams.
    await tx
      .delete(organisationGroups)
      .where(
        and(
          eq(organisationGroups.organisationId, team.organisationId),
          eq(organisationGroups.type, OrganisationGroupType.INTERNAL_TEAM),
          notExists(
            tx
              .select({ id: teamGroups.id })
              .from(teamGroups)
              .where(eq(teamGroups.organisationGroupId, organisationGroups.id)),
          ),
        ),
      );
  });

  await jobs.triggerJob({
    name: 'send.team-deleted.email',
    payload: {
      team: {
        name: team.name,
        url: team.url,
      },
      members: membersToNotify,
      organisationId: team.organisationId,
    },
  });
};

type SendTeamDeleteEmailOptions = {
  email: string;
  team: Pick<Team, 'url' | 'name'>;
  organisationId: string;
};

export const sendTeamDeleteEmail = async ({ email, team, organisationId }: SendTeamDeleteEmailOptions) => {
  const template = createElement(TeamDeleteEmailTemplate, {
    assetBaseUrl: NEXT_PUBLIC_WEBAPP_URL(),
    baseUrl: NEXT_PUBLIC_WEBAPP_URL(),
    teamUrl: team.url,
  });

  const { branding, senderEmail, emailTransport } = await getEmailContext({
    emailType: 'INTERNAL',
    source: {
      type: 'organisation',
      organisationId,
    },
  });

  const [html, text] = await Promise.all([
    renderEmail(template, { branding }),
    renderEmail(template, { branding, plainText: true }),
  ]);

  await emailTransport.sendMail({
    to: email,
    from: senderEmail,
    subject: `Team "${team.name}" has been deleted on Graffiti`,
    html,
    text,
  });
};
