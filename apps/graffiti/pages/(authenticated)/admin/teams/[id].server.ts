import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';

import { adminTeamRequest } from '../../../../src/client/admin/organisations-views';
import { loadFatePage } from '../../../../src/server/fate/page-reads';
import { requireAdmin } from '../../../../src/server/require-admin';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Manage team' }));

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

  const teamId = Number(c.req.param('id'));

  const page = await loadFatePage(c, (fate) => fate.request(adminTeamRequest(teamId)));

  return {
    ...page,
    teamId,
  };
});
