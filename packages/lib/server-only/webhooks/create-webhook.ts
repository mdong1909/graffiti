import { db } from '@graffiti/db';
import type { WebhookTriggerEvents } from '@graffiti/db/enums';
import { webhooks } from '@graffiti/db/schema';

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/teams';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { findTeamWithAccess } from './team-access';

export interface CreateWebhookOptions {
  webhookUrl: string;
  eventTriggers: Array<WebhookTriggerEvents>;
  secret: string | null;
  enabled: boolean;
  userId: number;
  teamId: number;
}

export const createWebhook = async ({
  webhookUrl,
  eventTriggers,
  secret,
  enabled,
  userId,
  teamId,
}: CreateWebhookOptions) => {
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

  const [webhook] = await db
    .insert(webhooks)
    .values({
      webhookUrl,
      eventTriggers,
      secret,
      enabled,
      userId,
      teamId,
    })
    .returning();

  return webhook;
};
