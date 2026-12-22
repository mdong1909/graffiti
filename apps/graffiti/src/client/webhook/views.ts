import { view } from "react-fate";

import type { Team, Webhook, WebhookCall, WebhookCallsPage } from "../../server/fate/server";

export const WebhookView = view<Webhook>()({
  id: true,
  teamId: true,
  webhookUrl: true,
  events: true,
  enabled: true,
  createdAt: true,
});

export const TeamWebhookListView = {
  items: {
    node: WebhookView,
  },
} as const;

export const TeamWebhooksView = view<Team>()({
  id: true,
  webhooks: TeamWebhookListView,
});

/**
 * The team's webhooks, for the Webhooks settings page.
 */
export const teamWebhooksRequest = (teamUrl: string) =>
  ({
    team: {
      args: {
        url: teamUrl,
      },
      view: TeamWebhooksView,
    },
  }) as const;

/**
 * One webhook, or null when the viewer cannot manage it or it is the external 2FA endpoint.
 */
export const webhookRequest = (id: string) =>
  ({
    webhook: {
      args: {
        id,
      },
      view: WebhookView,
    },
  }) as const;

export const WebhookCallView = view<WebhookCall>()({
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

export const WebhookCallListView = {
  items: {
    node: WebhookCallView,
  },
} as const;

export const WebhookCallsPageView = view<WebhookCallsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  calls: WebhookCallListView,
});

export type TWebhookCallsRequestFilters = {
  webhookId: string;
  page?: number;
  perPage?: number;
  status?: string;
  query?: string;
  events?: Array<string>;
};

/**
 * A page of a webhook's calls, or null when the viewer cannot manage the webhook's team.
 */
export const webhookCallsRequest = ({
  webhookId,
  page,
  perPage,
  status,
  query,
  events,
}: TWebhookCallsRequestFilters) =>
  ({
    webhookCalls: {
      args: {
        webhookId,
        page,
        perPage,
        status,
        query,
        events,
      },
      view: WebhookCallsPageView,
    },
  }) as const;
