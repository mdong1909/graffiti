import { and, desc, eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { webhooks } from '@graffiti/db/schema';

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/teams';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { findTeamWithAccess } from './team-access';
import { isTeamWebhookCondition } from './webhook';

export const getWebhooksByTeamId = async (teamId: number, userId: number) => {
  const team = await findTeamWithAccess({
    teamId,
    userId,
    roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_TEAM'],
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Team not found',
    });
  }

  return await db.query.webhooks.findMany({
    columns: {
      secret: false,
    },
    where: and(eq(webhooks.teamId, teamId), isTeamWebhookCondition()),
    orderBy: desc(webhooks.createdAt),
  });
};
