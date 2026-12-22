import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { webhooks } from "../../../db/schema/index";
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
