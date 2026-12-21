import { and, eq } from 'drizzle-orm';

import { db } from '@graffiti/db';

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/teams';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { buildWebhookTeamAccessCondition } from './team-access';
import { isTeamWebhookCondition } from './webhook';

export type GetWebhookByIdOptions = {
  id: string;
  userId: number;
  teamId: number;
};

export const getWebhookById = async ({ id, userId, teamId }: GetWebhookByIdOptions) => {
  const webhook = await db.query.webhooks.findFirst({
    columns: {
      secret: false,
    },
    where: (webhook) =>
      and(
        eq(webhook.id, id),
        isTeamWebhookCondition(webhook.events),
        buildWebhookTeamAccessCondition(
          {
            teamId,
            userId,
            roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP.MANAGE_TEAM,
          },
          webhook.teamId,
        ),
      ),
  });

  if (!webhook) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Webhook not found',
    });
  }

  return webhook;
};
