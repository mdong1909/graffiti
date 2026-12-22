import { and, eq } from "drizzle-orm";

import { db } from "@graffiti/db";
import { webhookCalls, webhooks } from "@graffiti/db/schema";

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "../../constants/teams";
import { AppError, AppErrorCode } from "../../errors/app-error";
import { jobs } from "../../jobs/client";
import { ZWebhookDocumentEventSchema } from "../../types/webhook-payload";
import { buildWebhookTeamAccessCondition } from "./team-access";

export type ResendWebhookCallOptions = {
  userId: number;
  teamId: number;
  webhookId: string;
  webhookCallId: string;
};

export const resendWebhookCall = async ({
  userId,
  teamId,
  webhookId,
  webhookCallId,
}: ResendWebhookCallOptions) => {
  const [row] = await db
    .select({
      webhookCall: webhookCalls,
    })
    .from(webhookCalls)
    .innerJoin(webhooks, eq(webhooks.id, webhookCalls.webhookId))
    .where(
      and(
        eq(webhookCalls.id, webhookCallId),
        eq(webhooks.id, webhookId),
        buildWebhookTeamAccessCondition({
          teamId,
          userId,
          roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP.MANAGE_TEAM,
        }),
      ),
    )
    .limit(1);

  const webhookCall = row?.webhookCall;

  if (!webhookCall) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  // Only document events can be sent again. Other events are stored with their credentials redacted.
  const event = ZWebhookDocumentEventSchema.safeParse(webhookCall.requestBody);

  if (!event.success) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "This webhook call cannot be resent",
    });
  }

  await jobs.triggerJob({
    name: "internal.execute-webhook",
    payload: {
      webhookId,
      event: event.data,
    },
  });

  return webhookCall;
};
