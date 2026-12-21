import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';

import {
  ADMIN_RULE_EVENTS_URL_FILTERS,
  toAdminRuleEventsFilters,
} from '../../../../src/client/admin/rule-events-filters';
import { adminRuleMatchesRequest, adminRulesRequest } from '../../../../src/client/admin/rules-views';
import { parseUrlFilters } from '../../../../src/client/use-url-filters';
import { loadFatePage } from '../../../../src/server/fate/page-reads';
import { requireAdmin } from '../../../../src/server/require-admin';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Rule Events' }));

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

  const filters = parseUrlFilters(ADMIN_RULE_EVENTS_URL_FILTERS, new URL(c.req.url).searchParams);

  return await loadFatePage(c, (fate) =>
    Promise.all([
      fate.request(adminRulesRequest()),
      fate.request(adminRuleMatchesRequest(toAdminRuleEventsFilters(filters))),
    ]),
  );
});
