import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TWebhookDocumentEventType } from "@graffiti/shared/types/webhook-event.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { webhooks } from "../../../db/schema/index";
import { buildWebhookTeamAccessCondition } from "./team-access";
import { assertSecureWebhookUrl, isTeamWebhookCondition, WEBHOOK_PUBLIC_COLUMNS } from "./webhook";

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
          roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
        }),
      ),
    )
    .returning(WEBHOOK_PUBLIC_COLUMNS);

  if (!webhook) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Webhook not found",
    });
  }

  return webhook;
};
