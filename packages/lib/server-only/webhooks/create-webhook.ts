import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "../../constants/teams";
import { AppError, AppErrorCode } from "../../errors/app-error";
import type { TWebhookDocumentEventType } from "../../types/webhook-event";
import { findTeamWithAccess } from "./team-access";
import { Webhook } from "./webhook";

export type CreateWebhookOptions = {
  webhookUrl: string;
  events: Array<TWebhookDocumentEventType>;
  enabled: boolean;
  userId: number;
  teamId: number;
};

/**
 * Create a team webhook. The returned row holds the generated signing secret, which no other route returns.
 */
export const createWebhook = async ({
  webhookUrl,
  events,
  enabled,
  userId,
  teamId,
}: CreateWebhookOptions) => {
  const team = await findTeamWithAccess({
    teamId,
    userId,
    roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  return await Webhook.create({
    teamId,
    userId,
    webhookUrl,
    events,
    enabled,
  });
};
