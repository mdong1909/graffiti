import { and, desc, eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { webhooks } from '@graffiti/db/schema';

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/teams';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { WEBHOOK_VERSION } from '../../types/webhook-v2';
import { findTeamWithAccess } from './team-access';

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
    where: and(eq(webhooks.teamId, teamId), eq(webhooks.version, WEBHOOK_VERSION.V1)),
    orderBy: desc(webhooks.createdAt),
  });
};
