import { WebhookCallStatus } from '@graffiti/db/enums';
import { and, arrayContains, arrayOverlaps, asc, eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { webhookCalls, webhooks } from '@graffiti/db/schema';
import type { Webhook as WebhookModel } from '@graffiti/db/types';

import { AppError, AppErrorCode } from '../../../errors/app-error';
import type { TWebhookV2Event, TWebhookV2EventData, TWebhookV2EventType } from '../../../types/webhook-v2';
import {
  WEBHOOK_V2_REDACTED_FIELDS,
  WEBHOOK_V2_SINGLE_SUBSCRIBER_EVENT_TYPES,
  WEBHOOK_VERSION,
} from '../../../types/webhook-v2';
import { prefixedId } from '../../../universal/id';
import { logger } from '../../../utils/logger';
import { fetchWithTimeout } from '../../../utils/timeout';
import { assertNotPrivateUrl, isSSRFBypassedHost } from '../assert-webhook-url';
import type { WebhookJsonValue } from '../read-webhook-response-body';
import { readWebhookResponseBody } from '../read-webhook-response-body';
import { generateWebhookSecret, signWebhookRequest } from './sign-webhook-request';

export type CreateWebhookOptions = {
  teamId: number;
  userId: number;
  webhookUrl: string;
  events: Array<TWebhookV2EventType>;
};

export type UpdateWebhookUrlOptions = {
  id: string;
  webhookUrl: string;
};

export type FindWebhookSubscriberOptions = {
  teamId: number;
  type: TWebhookV2EventType;
  /**
   * Also find a webhook that is disabled and so receives nothing.
   */
  includeDisabled?: boolean;
};

export type SendWebhookSyncOptions<T extends TWebhookV2EventType> = {
  webhook: Pick<WebhookModel, 'id' | 'webhookUrl' | 'secret'>;
  type: T;
  data: TWebhookV2EventData[T];
  timeoutMs: number;
};

export type SendWebhookSyncResult = {
  eventId: string;
  success: boolean;
  /**
   * The HTTP status of the response, or 0 when no response arrived.
   */
  responseCode: number;
  error?: string;
};

/**
 * Version 2 webhooks only. Version 1 webhooks still go through the functions in `server-only/webhooks`.
 *
 * Nothing here checks who is calling. The caller checks that the user can manage the team.
 */
export class Webhook {
  /**
   * Create a webhook with a generated signing secret.
   */
  static async create({ teamId, userId, webhookUrl, events }: CreateWebhookOptions) {
    assertSecureWebhookUrl(webhookUrl);

    await assertNoOtherSubscriber({
      teamId,
      events,
    });

    const [webhook] = await db
      .insert(webhooks)
      .values({
        webhookUrl,
        version: WEBHOOK_VERSION.V2,
        eventTriggers: [],
        events,
        secret: generateWebhookSecret(),
        enabled: true,
        userId,
        teamId,
      })
      .returning();

    return webhook;
  }

  /**
   * Point a webhook at another URL. The signing secret stays the same.
   */
  static async updateUrl({ id, webhookUrl }: UpdateWebhookUrlOptions) {
    assertSecureWebhookUrl(webhookUrl);

    const [webhook] = await db
      .update(webhooks)
      .set({
        webhookUrl,
      })
      .where(and(eq(webhooks.id, id), eq(webhooks.version, WEBHOOK_VERSION.V2)))
      .returning();

    if (!webhook) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Webhook not found',
      });
    }

    return webhook;
  }

  static async delete({ id }: { id: string }) {
    const deleted = await db
      .delete(webhooks)
      .where(and(eq(webhooks.id, id), eq(webhooks.version, WEBHOOK_VERSION.V2)))
      .returning({ id: webhooks.id });

    if (deleted.length === 0) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Webhook not found',
      });
    }
  }

  /**
   * Find the webhook of a team that receives an event type.
   *
   * Only for event types that allow a single subscriber per team.
   */
  static async findSubscriber({ teamId, type, includeDisabled }: FindWebhookSubscriberOptions) {
    const webhook = await db.query.webhooks.findFirst({
      where: and(
        eq(webhooks.teamId, teamId),
        includeDisabled ? undefined : eq(webhooks.enabled, true),
        eq(webhooks.version, WEBHOOK_VERSION.V2),
        arrayContains(webhooks.events, [type]),
      ),
      orderBy: asc(webhooks.createdAt),
    });

    return webhook ?? null;
  }

  /**
   * Send one signed event and wait for the response, for a caller that cannot continue without it.
   *
   * Nothing is queued or retried. The call is stored in the webhook logs with the fields in
   * `WEBHOOK_V2_REDACTED_FIELDS` replaced, so the event data can hold a credential.
   * Only a 2xx response is a success. A redirect is not followed. `timeoutMs` covers the whole exchange.
   */
  static async sendSync<T extends TWebhookV2EventType>({
    webhook,
    type,
    data,
    timeoutMs,
  }: SendWebhookSyncOptions<T>): Promise<SendWebhookSyncResult> {
    const now = new Date();

    const event: TWebhookV2Event<T> = {
      id: prefixedId('evt', 24),
      type,
      timestamp: now.toISOString(),
      data,
    };

    let result: SendWebhookSyncResult;
    let responseHeaders: Record<string, string> = {};
    let responseBody: WebhookJsonValue;

    try {
      if (!webhook.secret) {
        throw new Error('Webhook has no signing secret');
      }

      const body = JSON.stringify(event);

      assertSecureWebhookUrl(webhook.webhookUrl);
      await assertNotPrivateUrl(webhook.webhookUrl);

      const response = await fetchWithTimeout(webhook.webhookUrl, {
        method: 'POST',
        body,
        redirect: 'manual',
        timeoutMs,
        headers: {
          'content-type': 'application/json',
          ...signWebhookRequest({
            secret: webhook.secret,
            id: event.id,
            timestamp: Math.floor(now.getTime() / 1000),
            body,
          }),
        },
      });

      responseHeaders = Object.fromEntries(response.headers.entries());
      responseBody = await readWebhookResponseBody(response, {
        timeoutMs: timeoutMs - (Date.now() - now.getTime()),
      });

      result = {
        eventId: event.id,
        success: response.ok,
        responseCode: response.status,
      };
    } catch (error_) {
      const error = error_ instanceof Error ? error_.message : 'Unknown error';

      responseBody = error;

      result = {
        eventId: event.id,
        success: false,
        responseCode: 0,
        error,
      };
    }

    await storeWebhookCall({
      webhook,
      event,
      result,
      responseHeaders,
      responseBody,
    });

    return result;
  }
}

type StoreWebhookCallOptions = {
  webhook: Pick<WebhookModel, 'id' | 'webhookUrl'>;
  event: TWebhookV2Event;
  result: SendWebhookSyncResult;
  responseHeaders: Record<string, string>;
  responseBody: WebhookJsonValue;
};

const storeWebhookCall = async ({ webhook, event, result, responseHeaders, responseBody }: StoreWebhookCallOptions) => {
  const data: Record<string, WebhookJsonValue> = {
    ...event.data,
  };

  for (const field of WEBHOOK_V2_REDACTED_FIELDS[event.type]) {
    data[field] = '[redacted]';
  }

  try {
    await db.insert(webhookCalls).values({
      webhookId: webhook.id,
      url: webhook.webhookUrl,
      eventType: event.type,
      eventId: event.id,
      status: result.success ? WebhookCallStatus.SUCCESS : WebhookCallStatus.FAILED,
      requestBody: {
        ...event,
        data,
      },
      responseCode: result.responseCode,
      responseHeaders,
      responseBody,
    });
  } catch (error) {
    // The receiver has already acted on the request, so a log that cannot be written must not fail the send.
    logger.error({
      msg: 'Failed to store webhook call',
      webhookId: webhook.id,
      eventId: event.id,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

/**
 * Version 2 payloads can hold a credential, so they only go over HTTPS.
 *
 * Hosts in NEXT_PRIVATE_WEBHOOK_SSRF_BYPASS_HOSTS are exempt, so self-hosters can reach a receiver inside their network.
 */
const assertSecureWebhookUrl = (url: string) => {
  if (new URL(url).protocol === 'https:' || isSSRFBypassedHost(url)) {
    return;
  }

  throw new AppError(AppErrorCode.WEBHOOK_HTTPS_REQUIRED, {
    message: 'Version 2 webhooks require an HTTPS URL',
  });
};

/**
 * Throws when another webhook of the team already subscribes to one of the single-subscriber events.
 *
 * Disabled webhooks count too, so enabling a webhook can never create a second subscriber.
 */
const assertNoOtherSubscriber = async ({ teamId, events }: Pick<CreateWebhookOptions, 'teamId' | 'events'>) => {
  const singleSubscriberEvents = events.filter((event) => WEBHOOK_V2_SINGLE_SUBSCRIBER_EVENT_TYPES.includes(event));

  if (singleSubscriberEvents.length === 0) {
    return;
  }

  const conflictingWebhook = await db.query.webhooks.findFirst({
    columns: {
      id: true,
    },
    where: and(
      eq(webhooks.teamId, teamId),
      eq(webhooks.version, WEBHOOK_VERSION.V2),
      arrayOverlaps(webhooks.events, singleSubscriberEvents),
    ),
  });

  if (conflictingWebhook) {
    throw new AppError(AppErrorCode.WEBHOOK_EVENT_ALREADY_SUBSCRIBED, {
      message: `Webhook ${conflictingWebhook.id} already subscribes to ${singleSubscriberEvents.join(', ')}. Only one webhook per team can subscribe to these events.`,
    });
  }
};
