import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../../../db/client";
import { webhooks } from "../../../../../db/schema/index";
import { Webhook } from "../../../webhooks/webhook";
import type { TExecuteWebhookJobDefinition } from "./execute-webhook";

const WEBHOOK_TIMEOUT_MS = 10_000;

export const run = async ({
  payload,
  io,
}: {
  payload: TExecuteWebhookJobDefinition;
  io: JobRunIO;
}) => {
  const { webhookId, event } = payload;

  // Each attempt is its own step, so a webhook that answers with an error is retried with backoff
  // and every attempt leaves a `WebhookCall` row.
  return await io.runTask(`call-webhook-${webhookId}`, async () => {
    const webhook = await db.query.webhooks.findFirst({
      columns: {
        id: true,
        webhookUrl: true,
        secret: true,
      },
      where: eq(webhooks.id, webhookId),
    });

    if (!webhook) {
      throw new AppError(AppErrorCode.NOT_FOUND, { message: `Webhook ${webhookId} not found` });
    }

    const result = await Webhook.deliver({
      webhook,
      event,
      timeoutMs: WEBHOOK_TIMEOUT_MS,
    });

    if (!result.success) {
      throw new Error(`Webhook execution failed with status ${result.responseCode}`);
    }

    return {
      success: true,
      status: result.responseCode,
    };
  });
};
