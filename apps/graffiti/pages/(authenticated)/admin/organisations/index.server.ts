import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';

import { adminOrganisationsRequest, parsePagingSearchParams } from '../../../../src/client/admin/organisations-views';
import { loadFatePage } from '../../../../src/server/fate/page-reads';
import { requireAdmin } from '../../../../src/server/require-admin';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Manage organisations' }));

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

  const filters = parsePagingSearchParams(new URL(c.req.url).searchParams);

  return await loadFatePage(c, (fate) => fate.request(adminOrganisationsRequest(filters)));
});
