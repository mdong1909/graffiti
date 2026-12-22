import { createWebhook } from "@graffiti/lib/server-only/webhooks/create-webhook";
import { deleteWebhookById } from "@graffiti/lib/server-only/webhooks/delete-webhook-by-id";
import { editWebhook } from "@graffiti/lib/server-only/webhooks/edit-webhook";
import { getWebhookById } from "@graffiti/lib/server-only/webhooks/get-webhook-by-id";
import { resendWebhookCall } from "@graffiti/lib/server-only/webhooks/resend-webhook-call";
import { triggerTestWebhook } from "@graffiti/lib/server-only/webhooks/trigger-test-webhook";
import { WEBHOOK_DOCUMENT_EVENT_TYPES } from "@graffiti/lib/types/webhook-event";
import { ZWebhookDataSchema } from "@graffiti/lib/types/webhook-request";
import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import { readRecord, viewerMutation } from "../define";
import {
  toWebhookCallRecord,
  toWebhookRecord,
  webhookCallDataView,
  webhookDataView,
} from "./types";
import type { Webhook, WebhookRecord } from "./types";

export type CreatedWebhookRecord = {
  id: string;
  /**
   * The signing secret, which only this answer carries.
   */
  secret: string;
  webhook: WebhookRecord;
};

/**
 * What creating a webhook answers: the webhook, and its signing secret once. Never readable by id.
 */
export const createdWebhookDataView = dataView<CreatedWebhookRecord>("CreatedWebhook")({
  id: true,
  secret: true,
  webhook: webhookDataView,
});

export type CreatedWebhook = Entity<
  typeof createdWebhookDataView,
  "CreatedWebhook",
  { webhook: Webhook }
>;

const ZTeamWebhookSchema = z.object({
  teamId: z.number().int(),
  id: z.string(),
});

export const ZCreateWebhookInputSchema = ZWebhookDataSchema.extend({
  teamId: z.number().int(),
});

export const ZEditWebhookInputSchema = ZTeamWebhookSchema.extend({
  data: ZWebhookDataSchema,
});

export const ZTestWebhookInputSchema = ZTeamWebhookSchema.extend({
  event: z.enum(WEBHOOK_DOCUMENT_EVENT_TYPES),
});

export const ZResendWebhookCallInputSchema = z.object({
  teamId: z.number().int(),
  webhookId: z.string(),
  webhookCallId: z.string(),
});

export const webhookMutations = {
  "webhook.create": viewerMutation({
    type: "CreatedWebhook",
    input: ZCreateWebhookInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, webhookUrl, events, enabled } = input;

      const webhook = await createWebhook({
        enabled,
        webhookUrl,
        events,
        teamId,
        userId: viewer.id,
      });

      return await readRecord(
        ctx,
        createdWebhookDataView,
        {
          id: webhook.id,
          secret: webhook.secret ?? "",
          webhook: toWebhookRecord(webhook),
        },
        selection,
      );
    },
  }),

  "webhook.edit": viewerMutation({
    type: "Webhook",
    input: ZEditWebhookInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, id, data } = input;

      const webhook = await editWebhook({
        id,
        data,
        userId: viewer.id,
        teamId,
      });

      return await readRecord(ctx, webhookDataView, toWebhookRecord(webhook), selection);
    },
  }),

  "webhook.delete": viewerMutation({
    type: "Webhook",
    input: ZTeamWebhookSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, id } = input;

      const webhook = await deleteWebhookById({
        id,
        teamId,
        userId: viewer.id,
      });

      return await readRecord(ctx, webhookDataView, toWebhookRecord(webhook), selection);
    },
  }),

  "webhook.test": viewerMutation({
    type: "Webhook",
    input: ZTestWebhookInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, id, event } = input;

      await triggerTestWebhook({
        id,
        event,
        userId: viewer.id,
        teamId,
      });

      const webhook = await getWebhookById({
        id,
        userId: viewer.id,
        teamId,
      });

      return await readRecord(ctx, webhookDataView, toWebhookRecord(webhook), selection);
    },
  }),

  "webhook.resendCall": viewerMutation({
    type: "WebhookCall",
    input: ZResendWebhookCallInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, webhookId, webhookCallId } = input;

      const webhookCall = await resendWebhookCall({
        userId: viewer.id,
        teamId,
        webhookId,
        webhookCallId,
      });

      return await readRecord(
        ctx,
        webhookCallDataView,
        toWebhookCallRecord(webhookCall),
        selection,
      );
    },
  }),
};
