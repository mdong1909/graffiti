import { generateSampleWebhookDocument } from "@graffiti/server/webhooks/trigger/generate-sample-data.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TWebhookDocumentEventType } from "@graffiti/shared/types/webhook-event.ts";

import { jobs } from "../jobs/client";
import { getWebhookById } from "./get-webhook-by-id";
import { Webhook } from "./webhook";

export type TriggerTestWebhookOptions = {
  id: string;
  event: TWebhookDocumentEventType;
  userId: number;
  teamId: number;
};

export const triggerTestWebhook = async ({
  id,
  event,
  userId,
  teamId,
}: TriggerTestWebhookOptions) => {
  const webhook = await getWebhookById({ id, userId, teamId });

  if (!webhook.enabled) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Webhook is disabled",
    });
  }

  if (!webhook.events.includes(event)) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Webhook does not support event: ${event}`,
    });
  }

  await jobs.triggerJob({
    name: "internal.execute-webhook",
    payload: {
      webhookId: webhook.id,
      event: Webhook.createEvent(event, generateSampleWebhookDocument(event)),
    },
  });
};
