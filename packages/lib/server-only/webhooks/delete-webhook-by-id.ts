import { and, eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { webhooks } from '@graffiti/db/schema';

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/teams';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { WEBHOOK_VERSION } from '../../types/webhook-v2';
import { buildWebhookTeamAccessCondition } from './team-access';

export type DeleteWebhookByIdOptions = {
  id: string;
  userId: number;
  teamId: number;
};

export const deleteWebhookById = async ({ id, userId, teamId }: DeleteWebhookByIdOptions) => {
  const [webhook] = await db
    .delete(webhooks)
    .where(
      and(
        eq(webhooks.id, id),
        eq(webhooks.version, WEBHOOK_VERSION.V1),
        buildWebhookTeamAccessCondition({
          teamId,
          userId,
          roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_TEAM'],
        }),
      ),
    )
    .returning();

  if (!webhook) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Webhook not found',
    });
  }

  return webhook;
};
