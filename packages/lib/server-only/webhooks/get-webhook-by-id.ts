import { and, eq } from 'drizzle-orm';

import { db } from '@graffiti/db';

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/teams';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { WEBHOOK_VERSION } from '../../types/webhook-v2';
import { buildWebhookTeamAccessCondition } from './team-access';

export type GetWebhookByIdOptions = {
  id: string;
  userId: number;
  teamId: number;
};

export const getWebhookById = async ({ id, userId, teamId }: GetWebhookByIdOptions) => {
  const webhook = await db.query.webhooks.findFirst({
    where: (webhook) =>
      and(
        eq(webhook.id, id),
        eq(webhook.version, WEBHOOK_VERSION.V1),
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
