import { and, eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { webhooks } from '@graffiti/db/schema';

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/teams';
import { AppError, AppErrorCode } from '../../errors/app-error';
import type { TWebhookDocumentEventType } from '../../types/webhook-event';
import { buildWebhookTeamAccessCondition } from './team-access';
import { assertSecureWebhookUrl, isTeamWebhookCondition, WEBHOOK_PUBLIC_COLUMNS } from './webhook';

export type EditWebhookOptions = {
  id: string;
  data: {
    webhookUrl: string;
    events: Array<TWebhookDocumentEventType>;
    enabled: boolean;
  };
  userId: number;
  teamId: number;
};

/**
 * The signing secret stays the same.
 */
export const editWebhook = async ({ id, data, userId, teamId }: EditWebhookOptions) => {
  assertSecureWebhookUrl(data.webhookUrl);

  const [webhook] = await db
    .update(webhooks)
    .set({
      webhookUrl: data.webhookUrl,
      events: data.events,
      enabled: data.enabled,
    })
    .where(
      and(
        eq(webhooks.id, id),
        isTeamWebhookCondition(),
        buildWebhookTeamAccessCondition({
          teamId,
          userId,
          roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_TEAM'],
        }),
      ),
    )
    .returning(WEBHOOK_PUBLIC_COLUMNS);

  if (!webhook) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Webhook not found',
    });
  }

  return webhook;
};
