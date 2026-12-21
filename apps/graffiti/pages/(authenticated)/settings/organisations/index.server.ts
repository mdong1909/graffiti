import { OrganisationMemberInviteStatus } from '@graffiti/db/enums';
import { defineHandler, defineHead } from 'void';
import type { InferProps } from 'void';

import { organisationInvitationsRequest, organisationsRequest } from '../../../../src/client/organisation/views';
import { loadFatePage } from '../../../../src/server/fate/page-reads';
import { requireSession } from '../../../../src/server/require-session';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Organisations' }));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);

  const page = await loadFatePage(
    c,
    async (fate) =>
      await Promise.all([
        fate.request(organisationsRequest()),
        fate.request(organisationInvitationsRequest(OrganisationMemberInviteStatus.PENDING)),
      ]),
  );

  return {
    ...page,
    userId: user.id,
  };
});
