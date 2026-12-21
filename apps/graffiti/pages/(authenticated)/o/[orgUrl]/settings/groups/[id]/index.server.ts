import { defineHandler, defineHead } from 'void';
import type { InferProps } from 'void';

import { organisationGroupRequest } from '../../../../../../../src/client/organisation/views';
import { loadFatePage } from '../../../../../../../src/server/fate/page-reads';
import { requireOrganisation } from '../../../../../../../src/server/organisation-access';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Organisation Group Settings' }));

export const loader = defineHandler(async (c) => {
  const { organisation } = await requireOrganisation(c, { requiresManage: true });
  const groupId = c.req.param('id') ?? '';

  const page = await loadFatePage(c, (fate) => fate.request(organisationGroupRequest(organisation.id, groupId)));

  return {
    ...page,
    organisationId: organisation.id,
    groupId,
  };
});
