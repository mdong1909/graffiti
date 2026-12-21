import { OrganisationMemberInviteStatus } from '@graffiti/db/enums';
import { defineHead, defineHandler } from 'void';
import type { InferProps } from 'void';

import {
  organisationMemberInvitesRequest,
  organisationMembersRequest,
} from '../../../../../../src/client/organisation/views';
import { loadFatePage } from '../../../../../../src/server/fate/page-reads';
import { requireOrganisation } from '../../../../../../src/server/organisation-access';
import { parseOrganisationTableSearchParams } from '../../../../../../src/shared/organisation-table-search-params';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Members' }));

export const loader = defineHandler(async (c) => {
  const { organisation } = await requireOrganisation(c, { requiresManage: true });

  const filters = {
    organisationId: organisation.id,
    ...parseOrganisationTableSearchParams(c.req.query()),
  };

  const page = await loadFatePage(c, async (fate) => {
    if (c.req.query('tab') === 'invites') {
      return await fate.request(
        organisationMemberInvitesRequest({
          ...filters,
          status: OrganisationMemberInviteStatus.PENDING,
        }),
      );
    }

    return await fate.request(organisationMembersRequest(filters));
  });

  return {
    ...page,
    orgUrl: organisation.url,
  };
});
