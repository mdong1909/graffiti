import { AppError, AppErrorCode } from "../../errors/app-error";
import { jobs } from "../../jobs/client";
import type { TWebhookDocumentEventType } from "../../types/webhook-event";
import { getWebhookById } from "./get-webhook-by-id";
import { generateSampleWebhookDocument } from "./trigger/generate-sample-data";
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
