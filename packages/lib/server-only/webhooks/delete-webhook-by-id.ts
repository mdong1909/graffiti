import { and, eq } from "drizzle-orm";

import { db } from "@graffiti/db";
import { webhooks } from "@graffiti/db/schema";

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "../../constants/teams";
import { AppError, AppErrorCode } from "../../errors/app-error";
import { buildWebhookTeamAccessCondition } from "./team-access";
import { isTeamWebhookCondition, WEBHOOK_PUBLIC_COLUMNS } from "./webhook";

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
