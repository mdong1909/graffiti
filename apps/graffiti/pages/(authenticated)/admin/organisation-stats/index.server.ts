import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';

import {
  allSubscriptionClaimsRequest,
  organisationStatsRequest,
  parseOrganisationStatsSearchParams,
} from '../../../../src/client/admin/organisations-views';
import { loadFatePage } from '../../../../src/server/fate/page-reads';
import { requireAdmin } from '../../../../src/server/require-admin';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Organisation Stats' }));

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

  const filters = parseOrganisationStatsSearchParams(new URL(c.req.url).searchParams);

  return await loadFatePage(c, (fate) =>
    Promise.all([fate.request(allSubscriptionClaimsRequest()), fate.request(organisationStatsRequest(filters))]),
  );
});
