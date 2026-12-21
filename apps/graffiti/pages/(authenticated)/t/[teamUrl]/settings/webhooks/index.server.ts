import { defineHandler, defineHead } from 'void';
import type { InferProps } from 'void';

import { teamWebhooksRequest } from '../../../../../../src/client/webhook/views';
import { loadFatePage } from '../../../../../../src/server/fate/page-reads';
import { requireTeamSettingsAccess } from '../../../../../../src/server/team-settings-access';

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const { team } = await requireTeamSettingsAccess(c);

  const page = await loadFatePage(c, (fate) => fate.request(teamWebhooksRequest(team.url)));

  return {
    ...page,
    teamUrl: team.url,
  };
});

export const head = defineHead(() => ({
  title: 'Webhooks',
}));
