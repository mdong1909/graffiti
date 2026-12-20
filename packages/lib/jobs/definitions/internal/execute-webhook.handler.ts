import { WebhookCallStatus } from '@graffiti/db/enums';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { executeWebhookCall } from '@graffiti/lib/server-only/webhooks/execute-webhook-call';
import { WEBHOOK_VERSION } from '@graffiti/lib/types/webhook-v2';
import { prisma } from '@graffiti/prisma';
import type { Prisma } from '@prisma/client';

import type { JobRunIO } from '../../client/_internal/job';
import type { TExecuteWebhookJobDefinition } from './execute-webhook';

export const run = async ({ payload, io: _io }: { payload: TExecuteWebhookJobDefinition; io: JobRunIO }) => {
  const { event, webhookId, data } = payload;

  const webhook = await prisma.webhook.findUniqueOrThrow({
    where: {
      id: webhookId,
    },
  });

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

  await prisma.webhookCall.create({
    data: {
      url,
      event,
      status: result.success ? WebhookCallStatus.SUCCESS : WebhookCallStatus.FAILED,
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- This is the JSON body that was sent.
      requestBody: payloadData as Prisma.InputJsonValue,
      responseCode: result.responseCode,
      responseBody: result.responseBody,
      responseHeaders: result.responseHeaders,
      webhookId: webhook.id,
    },
  });

  if (!result.success) {
    throw new Error(`Webhook execution failed with status ${result.responseCode}`);
  }

  return {
    success: true,
    status: result.responseCode,
  };
};
