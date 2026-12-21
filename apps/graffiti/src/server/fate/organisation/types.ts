import type { OrganisationMemberRole } from '@graffiti/db/enums';
import { getOrganisationsForUser } from '@graffiti/lib/server-only/organisation/get-organisations-for-user';
import { dataView } from '@nkzw/fate/server';
import type { Entity } from '@nkzw/fate/server';

import { requireViewer } from '../context';
import { fateType } from '../define';

export type OrganisationRecord = {
  id: string;
  name: string;
  url: string;
  /**
   * The viewer's highest role in it.
   */
  currentOrganisationRole: OrganisationMemberRole;
};

export const organisationDataView = dataView<OrganisationRecord>('Organisation')({
  id: true,
  name: true,
  url: true,
  currentOrganisationRole: true,
});

export type Organisation = Entity<typeof organisationDataView, 'Organisation'>;

/**
 * Organisations the viewer is a member of. Any other id loads nothing, the same as one that does not exist.
 */
export const organisationType = fateType<OrganisationRecord>({
  view: organisationDataView,
  byIds: async ({ ctx, ids }) =>
    await getOrganisationsForUser({
      userId: requireViewer(ctx).id,
      ids,
    }),
  root: {
    name: 'organisation',
    id: async (ctx, args) => {
      if (typeof args?.url !== 'string') {
        return null;
      }

      const [organisation] = await getOrganisationsForUser({
        userId: requireViewer(ctx).id,
        url: args.url,
      });

      return organisation?.id ?? null;
    },
  },
});

export default [organisationType];
