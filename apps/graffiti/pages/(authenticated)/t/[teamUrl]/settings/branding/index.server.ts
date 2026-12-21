import { defineHandler, defineHead } from 'void';
import type { InferProps } from 'void';

import { teamSettingsRequest } from '../../../../../../src/client/team/views';
import { loadFatePage } from '../../../../../../src/server/fate/page-reads';
import { requireTeamSettingsAccess } from '../../../../../../src/server/team-settings-access';

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const { team } = await requireTeamSettingsAccess(c);

  const page = await loadFatePage(c, (fate) => fate.request(teamSettingsRequest(team.url)));

  return {
    ...page,
    teamUrl: team.url,
  };
});

export const head = defineHead(() => ({
  title: 'Branding Preferences',
}));
