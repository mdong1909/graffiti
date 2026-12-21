import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';

import {
  RULE_PAGE_MATCHES_PER_PAGE,
  adminRuleMatchesRequest,
  adminRuleRequest,
} from '../../../../src/client/admin/rules-views';
import { loadFatePage } from '../../../../src/server/fate/page-reads';
import { requireAdmin } from '../../../../src/server/require-admin';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Edit Rule' }));

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

  const ruleId = c.req.param('id') ?? '';

  const page = await loadFatePage(c, (fate) =>
    Promise.all([
      fate.request(adminRuleRequest(ruleId)),
      fate.request(
        adminRuleMatchesRequest({
          ruleId,
          page: 1,
          perPage: RULE_PAGE_MATCHES_PER_PAGE,
        }),
      ),
    ]),
  );

  return {
    ...page,
    ruleId,
  };
});
