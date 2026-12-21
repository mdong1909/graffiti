import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';

import { adminRulesRequest } from '../../../../src/client/admin/rules-views';
import { loadFatePage } from '../../../../src/server/fate/page-reads';
import { requireAdmin } from '../../../../src/server/require-admin';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Rules' }));

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

  return await loadFatePage(c, (fate) => fate.request(adminRulesRequest()));
});
