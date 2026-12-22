import type { TWebhookDocumentEventType } from "@graffiti/shared/types/webhook-event.ts";
import { and, arrayContains, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { buildWebhookTeamAccessCondition } from "./team-access";

export type GetAllWebhooksByEventTriggerOptions = {
  event: TWebhookDocumentEventType;
  userId: number;
  teamId: number;
};

export const getAllWebhooksByEventTrigger = async ({
  event,
  userId,
  teamId,
}: GetAllWebhooksByEventTriggerOptions) => {
  return await db.query.webhooks.findMany({
    columns: {
      id: true,
    },
    where: (webhook) =>
      and(
        eq(webhook.enabled, true),
        arrayContains(webhook.events, [event]),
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
