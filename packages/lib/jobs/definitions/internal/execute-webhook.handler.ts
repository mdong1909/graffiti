import { db } from '@graffiti/db';
import { WebhookCallStatus } from '@graffiti/db/enums';
import { webhookCalls, webhooks } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { executeWebhookCall } from '@graffiti/lib/server-only/webhooks/execute-webhook-call';
import { WEBHOOK_VERSION } from '@graffiti/lib/types/webhook-v2';

import { eq } from 'drizzle-orm';

import type { JobRunIO } from '../../client/_internal/job';
import type { TExecuteWebhookJobDefinition } from './execute-webhook';

export const run = async ({ payload, io }: { payload: TExecuteWebhookJobDefinition; io: JobRunIO }) => {
  const { event, webhookId, data } = payload;

  // Each attempt is its own step, so a webhook that answers with an error is retried with backoff
  // and every attempt leaves a `WebhookCall` row.
  return await io.runTask(`call-webhook-${webhookId}`, async () => {
    const webhook = await db.query.webhooks.findFirst({
      where: eq(webhooks.id, webhookId),
    });

    if (!webhook) {
      throw new AppError(AppErrorCode.NOT_FOUND, { message: `Webhook ${webhookId} not found` });
    }

    // This job sends the secret in clear, which would leak a version 2 signing key and let anyone forge its requests.
    if (webhook.version !== WEBHOOK_VERSION.V1) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: `Webhook ${webhook.id} is not a version 1 webhook`,
      });
    }

    const { webhookUrl: url, secret } = webhook;

    const payloadData = {
      event,
      payload: data,
      createdAt: new Date().toISOString(),
      webhookEndpoint: url,
    };

    const result = await executeWebhookCall({ url, body: payloadData, secret });

    await db.insert(webhookCalls).values({
      url,
      event,
      status: result.success ? WebhookCallStatus.SUCCESS : WebhookCallStatus.FAILED,
      requestBody: payloadData,
      responseCode: result.responseCode,
      responseBody: result.responseBody,
      responseHeaders: result.responseHeaders,
      webhookId: webhook.id,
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
