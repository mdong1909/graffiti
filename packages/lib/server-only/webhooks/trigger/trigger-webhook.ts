import { jobs } from "../../../jobs/client";
import type { TWebhookDocumentEventType } from "../../../types/webhook-event";
import type { TWebhookDocument } from "../../../types/webhook-payload";
import { logger } from "../../../utils/logger";
import { getAllWebhooksByEventTrigger } from "../get-all-webhooks-by-event-trigger";
import { Webhook } from "../webhook";

export type TriggerWebhookOptions = {
  event: TWebhookDocumentEventType;
  data: TWebhookDocument;
  userId: number;
  teamId: number;
};

export const triggerWebhook = async ({ event, data, userId, teamId }: TriggerWebhookOptions) => {
  try {
    const registeredWebhooks = await getAllWebhooksByEventTrigger({ event, userId, teamId });

    if (registeredWebhooks.length === 0) {
      return;
    }

    const webhookEvent = Webhook.createEvent(event, data);

    await Promise.allSettled(
      registeredWebhooks.map(async (webhook) => {
        await jobs.triggerJob({
          name: "internal.execute-webhook",
          payload: {
            webhookId: webhook.id,
            event: webhookEvent,
          },
        });
      }),
    );
  } catch (error) {
    logger.error(error);
    throw new Error("Failed to trigger webhook", { cause: error });
  }
};
