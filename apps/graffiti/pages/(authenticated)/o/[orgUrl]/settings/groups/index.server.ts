import { OrganisationGroupType } from '@graffiti/db/enums';
import { defineHead, defineHandler } from 'void';
import type { InferProps } from 'void';

import { organisationGroupsRequest } from '../../../../../../src/client/organisation/views';
import { loadFatePage } from '../../../../../../src/server/fate/page-reads';
import { requireOrganisation } from '../../../../../../src/server/organisation-access';
import { parseOrganisationTableSearchParams } from '../../../../../../src/shared/organisation-table-search-params';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Groups' }));

export const loader = defineHandler(async (c) => {
  const { organisation } = await requireOrganisation(c, { requiresManage: true });

  const page = await loadFatePage(c, (fate) =>
    fate.request(
      organisationGroupsRequest({
        organisationId: organisation.id,
        ...parseOrganisationTableSearchParams(c.req.query()),
        types: [OrganisationGroupType.CUSTOM],
      }),
    ),
  );

  return {
    ...page,
    orgUrl: organisation.url,
  };
});
