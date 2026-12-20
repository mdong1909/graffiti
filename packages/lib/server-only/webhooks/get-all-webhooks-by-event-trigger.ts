import { and, arrayContains, eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import type { WebhookTriggerEvents } from '@graffiti/db/enums';

import { buildWebhookTeamAccessCondition } from './team-access';

export type GetAllWebhooksByEventTriggerOptions = {
  event: WebhookTriggerEvents;
  userId: number;
  teamId: number;
};

export const getAllWebhooksByEventTrigger = async ({ event, userId, teamId }: GetAllWebhooksByEventTriggerOptions) => {
  return await db.query.webhooks.findMany({
    where: (webhook) =>
      and(
        eq(webhook.enabled, true),
        arrayContains(webhook.eventTriggers, [event]),
        buildWebhookTeamAccessCondition(
          {
            teamId,
            userId,
          },
          webhook.teamId,
        ),
      ),
  });
};
