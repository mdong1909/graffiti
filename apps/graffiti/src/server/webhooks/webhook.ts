import {
  assertNotPrivateUrl,
  isSSRFBypassedHost,
} from "@graffiti/server/webhooks/assert-webhook-url.ts";
import type { WebhookJsonValue } from "@graffiti/server/webhooks/read-webhook-response-body.ts";
import { readWebhookResponseBody } from "@graffiti/server/webhooks/read-webhook-response-body.ts";
import {
  generateWebhookSecret,
  signWebhookRequest,
} from "@graffiti/server/webhooks/sign-webhook-request.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { prefixedId } from "@graffiti/shared/id.ts";
import { WebhookCallStatus } from "@graffiti/shared/records/enums.ts";
import type {
  TWebhookEvent,
  TWebhookEventData,
  TWebhookEventType,
} from "@graffiti/shared/types/webhook-event.ts";
import {
  WEBHOOK_REDACTED_FIELDS,
  WEBHOOK_SINGLE_SUBSCRIBER_EVENT_TYPES,
} from "@graffiti/shared/types/webhook-event.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { fetchWithTimeout } from "@graffiti/shared/utils/timeout.ts";
import { and, arrayContains, arrayOverlaps, asc, eq, not } from "drizzle-orm";

import { db } from "../../../db/client";
import { webhookCalls, webhooks } from "../../../db/schema/index";
import type { Webhook as WebhookModel } from "../../../db/types";

export type CreateWebhookOptions = {
  teamId: number;
  userId: number;
  webhookUrl: string;
  events: Array<TWebhookEventType>;
  enabled?: boolean;
};

export type UpdateWebhookUrlOptions = {
  id: string;
  webhookUrl: string;
};

export type FindWebhookSubscriberOptions = {
  teamId: number;
  type: TWebhookEventType;
  /**
   * Also find a webhook that is disabled and so receives nothing.
   */
  includeDisabled?: boolean;
};

export type SendWebhookSyncOptions<T extends TWebhookEventType> = {
  webhook: DeliverableWebhook;
  type: T;
  data: TWebhookEventData[T];
  timeoutMs: number;
};

export type DeliverWebhookEventOptions = {
  webhook: DeliverableWebhook;
  event: TWebhookEvent;
  timeoutMs: number;
};

type DeliverableWebhook = Pick<WebhookModel, "id" | "webhookUrl" | "secret">;

export type WebhookDeliveryResult = {
  eventId: string;
  success: boolean;
  /**
   * The HTTP status of the response, or 0 when no response arrived.
   */
  responseCode: number;
  error?: string;
};

/**
 * Nothing here checks who is calling. The caller checks that the user can manage the team.
 */
export class Webhook {
  /**
   * Create a webhook with a generated signing secret.
   */
  static async create({
    teamId,
    userId,
    webhookUrl,
    events,
    enabled = true,
  }: CreateWebhookOptions) {
    assertSecureWebhookUrl(webhookUrl);

    await assertNoOtherSubscriber({
      teamId,
      events,
    });

    const [webhook] = await db
      .insert(webhooks)
      .values({
        webhookUrl,
        events,
        secret: generateWebhookSecret(),
        enabled,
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
      .where(eq(webhooks.id, id))
      .returning();

    if (!webhook) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Webhook not found",
      });
    }

    return webhook;
  }

  static async delete({ id }: { id: string }) {
    const deleted = await db
      .delete(webhooks)
      .where(eq(webhooks.id, id))
      .returning({ id: webhooks.id });

    if (deleted.length === 0) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Webhook not found",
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
   * `WEBHOOK_REDACTED_FIELDS` replaced, so the event data can hold a credential.
   * Only a 2xx response is a success. A redirect is not followed. `timeoutMs` covers the whole exchange.
   */
  static async sendSync<T extends TWebhookEventType>({
    webhook,
    type,
    data,
    timeoutMs,
  }: SendWebhookSyncOptions<T>): Promise<WebhookDeliveryResult> {
    return await Webhook.deliver({
      webhook,
      event: Webhook.createEvent(type, data),
      timeoutMs,
    });
  }

  static createEvent<T extends TWebhookEventType>(
    type: T,
    data: TWebhookEventData[T],
    now = new Date(),
  ) {
    return {
      id: prefixedId("evt", 24),
      type,
      timestamp: now.toISOString(),
      data,
    } satisfies TWebhookEvent<T>;
  }

  /**
   * Make one signed delivery attempt of an event and store it in the webhook logs.
   *
   * Each attempt is signed with its own `webhook-timestamp`; the event ID stays the same, so receivers can drop a
   * repeat.
   */
  static async deliver({
    webhook,
    event,
    timeoutMs,
  }: DeliverWebhookEventOptions): Promise<WebhookDeliveryResult> {
    const now = new Date();

    let result: WebhookDeliveryResult;
    let responseHeaders: Record<string, string> = {};
    let responseBody: WebhookJsonValue;

    try {
      if (!webhook.secret) {
        throw new Error("Webhook has no signing secret");
      }

      const body = JSON.stringify(event);

      assertSecureWebhookUrl(webhook.webhookUrl);
      await assertNotPrivateUrl(webhook.webhookUrl);

      const response = await fetchWithTimeout(webhook.webhookUrl, {
        method: "POST",
        body,
        redirect: "manual",
        timeoutMs,
        headers: {
          "content-type": "application/json",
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
      const error = error_ instanceof Error ? error_.message : "Unknown error";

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

/**
 * Every column but the signing secret, which is only returned when the webhook is created.
 */
export const WEBHOOK_PUBLIC_COLUMNS = {
  id: webhooks.id,
  webhookUrl: webhooks.webhookUrl,
  events: webhooks.events,
  enabled: webhooks.enabled,
  createdAt: webhooks.createdAt,
  updatedAt: webhooks.updatedAt,
  userId: webhooks.userId,
  teamId: webhooks.teamId,
};

/**
 * Matches the webhooks a team manages on the Webhooks settings page, which leaves out the external 2FA endpoint.
 */
export const isTeamWebhookCondition = (events = webhooks.events) =>
  not(arrayOverlaps(events, WEBHOOK_SINGLE_SUBSCRIBER_EVENT_TYPES));

type StoreWebhookCallOptions = {
  webhook: Pick<WebhookModel, "id" | "webhookUrl">;
  event: TWebhookEvent;
  result: WebhookDeliveryResult;
  responseHeaders: Record<string, string>;
  responseBody: WebhookJsonValue;
};

const storeWebhookCall = async ({
  webhook,
  event,
  result,
  responseHeaders,
  responseBody,
}: StoreWebhookCallOptions) => {
  const data = {
    ...event.data,
  };

  for (const field of WEBHOOK_REDACTED_FIELDS[event.type] ?? []) {
    Reflect.set(data, field, "[redacted]");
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
      msg: "Failed to store webhook call",
      webhookId: webhook.id,
      eventId: event.id,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

/**
 * Payloads can hold a credential or personal data, so they only go over HTTPS.
 *
 * Hosts in WEBHOOK_SSRF_BYPASS_HOSTS are exempt, so self-hosters can reach a receiver inside their network.
 */
export const assertSecureWebhookUrl = (url: string) => {
  if (new URL(url).protocol === "https:" || isSSRFBypassedHost(url)) {
    return;
  }

  throw new AppError(AppErrorCode.WEBHOOK_HTTPS_REQUIRED, {
    message: "Webhooks require an HTTPS URL",
  });
};

/**
 * Throws when another webhook of the team already subscribes to one of the single-subscriber events.
 *
 * Disabled webhooks count too, so enabling a webhook can never create a second subscriber.
 */
const assertNoOtherSubscriber = async ({
  teamId,
  events,
}: Pick<CreateWebhookOptions, "teamId" | "events">) => {
  const singleSubscriberEvents = events.filter((event) =>
    WEBHOOK_SINGLE_SUBSCRIBER_EVENT_TYPES.includes(event),
  );

  if (singleSubscriberEvents.length === 0) {
    return;
  }

  const conflictingWebhook = await db.query.webhooks.findFirst({
    columns: {
      id: true,
    },
    where: and(eq(webhooks.teamId, teamId), arrayOverlaps(webhooks.events, singleSubscriberEvents)),
  });

  if (conflictingWebhook) {
    throw new AppError(AppErrorCode.WEBHOOK_EVENT_ALREADY_SUBSCRIBED, {
      message: `Webhook ${conflictingWebhook.id} already subscribes to ${singleSubscriberEvents.join(", ")}. Only one webhook per team can subscribe to these events.`,
    });
  }
};
