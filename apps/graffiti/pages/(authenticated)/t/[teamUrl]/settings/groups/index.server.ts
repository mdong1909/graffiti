import { ZUrlSearchParamsSchema } from '@graffiti/lib/types/search-params';
import { defineHandler, defineHead } from 'void';
import type { InferProps } from 'void';

import { customTeamGroupsRequest, teamInheritGroupRequest } from '../../../../../../src/client/team/views';
import { loadFatePage } from '../../../../../../src/server/fate/page-reads';
import { requireTeamSettingsAccess } from '../../../../../../src/server/team-settings-access';

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const { team } = await requireTeamSettingsAccess(c);

  const search = ZUrlSearchParamsSchema.parse(Object.fromEntries(new URL(c.req.url).searchParams));

  const page = await loadFatePage(c, (fate) =>
    Promise.all([
      fate.request(customTeamGroupsRequest(team.id, search)),
      fate.request(teamInheritGroupRequest(team.id)),
    ]),
  );

  return {
    ...page,
    teamId: team.id,
  };
});

export const head = defineHead(() => ({
  title: 'Team Groups',
}));
