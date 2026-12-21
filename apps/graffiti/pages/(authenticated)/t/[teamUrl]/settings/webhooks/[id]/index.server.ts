import { defineHandler, defineHead } from 'void';
import type { InferProps } from 'void';

import { external2faEndpointRequest } from '../../../../../../../src/client/team/views';
import { webhookCallsRequest, webhookRequest } from '../../../../../../../src/client/webhook/views';
import { loadFatePage } from '../../../../../../../src/server/fate/page-reads';
import { requireTeamSettingsAccess } from '../../../../../../../src/server/team-settings-access';
import { parseWebhookCallsSearchParams } from '../../../../../../../src/shared/webhook-calls-search-params';

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const { team } = await requireTeamSettingsAccess(c);

  const webhookId = c.req.param('id') ?? '';
  const filters = parseWebhookCallsSearchParams(new URL(c.req.url).searchParams);

  const page = await loadFatePage(c, (fate) =>
    Promise.all([
      fate.request(webhookRequest(webhookId)),
      fate.request(external2faEndpointRequest(team.id)),
      fate.request(
        webhookCallsRequest({
          webhookId,
          ...filters,
        }),
      ),
    ]),
  );

  return {
    ...page,
    webhookId,
  };
});

export const head = defineHead(() => ({
  title: 'Webhooks',
}));
