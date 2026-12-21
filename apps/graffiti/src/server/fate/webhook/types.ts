import type { WebhookCallStatus } from '@graffiti/db/enums';
import type { WebhookCall as WebhookCallRow } from '@graffiti/db/types';
import { findWebhookCalls } from '@graffiti/lib/server-only/webhooks/find-webhook-calls';
import { getWebhooksByIds } from '@graffiti/lib/server-only/webhooks/get-webhooks-by-ids';
import { dataView, list } from '@nkzw/fate/server';
import type { Entity } from '@nkzw/fate/server';

import { requireViewer } from '../context';
import { fateType } from '../define';
import { nullWhenNotFound } from '../errors';
import { parseWebhookCallsPageId, webhookCallsPageId } from './calls-page-id';

export type WebhookRecord = {
  id: string;
  teamId: number;
  webhookUrl: string;
  events: Array<string>;
  enabled: boolean;
  /**
   * ISO time.
   */
  createdAt: string;
};

export const webhookDataView = dataView<WebhookRecord>('Webhook')({
  id: true,
  teamId: true,
  webhookUrl: true,
  events: true,
  enabled: true,
  createdAt: true,
});

export type Webhook = Entity<typeof webhookDataView, 'Webhook'>;

/**
 * One delivery of a webhook. Bodies and headers are JSON text: fate would read a JSON array in a record as a
 * list of records and refuse it for having no ids.
 */
export type WebhookCallRecord = {
  id: string;
  webhookId: string;
  status: WebhookCallStatus;
  eventType: string;
  url: string;
  responseCode: number;
  createdAt: string;
  requestBody: string;
  responseHeaders: string;
  responseBody: string;
};

export const webhookCallDataView = dataView<WebhookCallRecord>('WebhookCall')({
  id: true,
  webhookId: true,
  status: true,
  eventType: true,
  url: true,
  responseCode: true,
  createdAt: true,
  requestBody: true,
  responseHeaders: true,
  responseBody: true,
});

export type WebhookCall = Entity<typeof webhookCallDataView, 'WebhookCall'>;

/**
 * A page of a webhook's calls as the logs table pages them, by number with a total, keyed by the filters that
 * made it (`calls-page-id.ts`).
 */
export type WebhookCallsPageRecord = {
  id: string;
  calls: Array<WebhookCallRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const webhookCallsPageDataView = dataView<WebhookCallsPageRecord>('WebhookCallsPage')({
  id: true,
  calls: list(webhookCallDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type WebhookCallsPage = Entity<
  typeof webhookCallsPageDataView,
  'WebhookCallsPage',
  { calls: Array<WebhookCall> }
>;

/**
 * Who may read a webhook by id: anyone who can manage the webhook's own team, the check tRPC's `getWebhookById`
 * made with the team the caller named.
 */
export const webhookType = fateType<WebhookRecord>({
  view: webhookDataView,
  byIds: async ({ ctx, ids }) =>
    (
      await getWebhooksByIds({
        ids,
        userId: requireViewer(ctx).id,
      })
    ).map(toWebhookRecord),
  root: {
    name: 'webhook',
    id: (_ctx, args) => (typeof args?.id === 'string' ? args.id : null),
  },
});

export const webhookCallType = fateType<WebhookCallRecord>({
  view: webhookCallDataView,
  byIds: async () => [],
});

export const webhookCallsPageType = fateType<WebhookCallsPageRecord>({
  view: webhookCallsPageDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = parseWebhookCallsPageId(id);

        if (!filters) {
          return null;
        }

        const result = await findWebhookCalls({
          userId: viewer.id,
          ...filters,
        }).catch(nullWhenNotFound);

        return result && toWebhookCallsPageRecord(id, result);
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: 'webhookCalls',
    id: (_ctx, args) => webhookCallsPageId(args),
  },
});

export const toWebhookRecord = (row: {
  id: string;
  teamId: number;
  webhookUrl: string;
  events: Array<string>;
  enabled: boolean;
  createdAt: Date;
}): WebhookRecord => ({
  id: row.id,
  teamId: row.teamId,
  webhookUrl: row.webhookUrl,
  events: row.events,
  enabled: row.enabled,
  createdAt: row.createdAt.toISOString(),
});

const toWebhookCallsPageRecord = (
  id: string,
  result: Awaited<ReturnType<typeof findWebhookCalls>>,
): WebhookCallsPageRecord => ({
  id,
  calls: result.data.map(toWebhookCallRecord),
  count: result.count,
  currentPage: result.currentPage,
  perPage: result.perPage,
  totalPages: result.totalPages,
});

export const toWebhookCallRecord = (row: WebhookCallRow): WebhookCallRecord => ({
  id: row.id,
  webhookId: row.webhookId,
  status: row.status,
  eventType: row.eventType,
  url: row.url,
  responseCode: row.responseCode,
  createdAt: row.createdAt.toISOString(),
  requestBody: JSON.stringify(row.requestBody, null, 2),
  responseHeaders: JSON.stringify(row.responseHeaders ?? {}),
  responseBody: JSON.stringify(row.responseBody, null, 2),
});

export default [webhookType, webhookCallType, webhookCallsPageType];
