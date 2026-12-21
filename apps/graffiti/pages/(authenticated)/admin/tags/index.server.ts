import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';

import { adminTagsRequest } from '../../../../src/client/admin/rules-views';
import { ADMIN_TAGS_URL_FILTERS, toAdminTagsFilters } from '../../../../src/client/admin/tag-filters';
import { parseUrlFilters } from '../../../../src/client/use-url-filters';
import { loadFatePage } from '../../../../src/server/fate/page-reads';
import { requireAdmin } from '../../../../src/server/require-admin';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Tags' }));

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

  const filters = parseUrlFilters(ADMIN_TAGS_URL_FILTERS, new URL(c.req.url).searchParams);

  return await loadFatePage(c, (fate) => fate.request(adminTagsRequest(toAdminTagsFilters(filters))));
});
