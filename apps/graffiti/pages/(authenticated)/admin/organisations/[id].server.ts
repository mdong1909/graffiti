import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';

import { adminOrganisationRequest } from '../../../../src/client/admin/organisations-views';
import { loadFatePage } from '../../../../src/server/fate/page-reads';
import { requireAdmin } from '../../../../src/server/require-admin';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Manage organisation' }));

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

  const organisationId = c.req.param('id') ?? '';

  const page = await loadFatePage(c, (fate) => fate.request(adminOrganisationRequest(organisationId)));

  return {
    ...page,
    organisationId,
  };
});
