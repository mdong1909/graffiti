import { OrganisationGroupType } from '@graffiti/db/enums';
import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { EXTENDED_ORGANISATION_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/organisations-translations';
import { Button } from '@graffiti/ui/primitives/button';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { DataTablePagination } from '@graffiti/ui/primitives/data-table-pagination';
import { Link } from '@void/react';
import { useMemo } from 'react';
import { useRefetch, useView } from 'react-fate';
import { usePageRequest } from 'void-fate/react';
import { RefreshProvider } from '~/client/fate/refresh-context';
import {
  OrganisationGroupsPageView,
  organisationGroupsRequest,
  toOrganisationGroup,
} from '~/client/organisation/views';
import { parseOrganisationTableSearchParams } from '~/shared/organisation-table-search-params';
import { useSearchParams } from '../../../src/client/use-search-params';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';

import { OrganisationGroupDeleteDialog } from '../dialogs/organisation-group-delete-dialog';

export const OrganisationGroupsDataTable = () => {
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();
  const organisation = useCurrentOrganisation();

  const request = organisationGroupsRequest({
    organisationId: organisation.id,
    ...parseOrganisationTableSearchParams(searchParams),
    types: [OrganisationGroupType.CUSTOM],
  });

  const { organisationGroups: groupsPageRef } = usePageRequest(request);
  const refetch = useRefetch(request);
  const groupsPage = useView(OrganisationGroupsPageView, groupsPageRef);

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const results = {
    data: (groupsPage?.groups.items ?? []).map(({ node }) => toOrganisationGroup(node)),
    perPage: groupsPage?.perPage ?? 10,
    currentPage: groupsPage?.currentPage ?? 1,
    totalPages: groupsPage?.totalPages ?? 1,
  };

  const columns = useMemo(() => {
    return [
      {
        header: 'Group',
        accessorKey: 'name',
      },
      {
        header: 'Role',
        accessorKey: 'organisationRole',
        cell: ({ row }) => EXTENDED_ORGANISATION_MEMBER_ROLE_MAP[row.original.organisationRole],
      },
      {
        header: 'Members',
        accessorKey: 'members',
        cell: ({ row }) => row.original.members.length,
      },
      {
        header: 'Assigned Teams',
        accessorKey: 'teams',
        cell: ({ row }) => row.original.teams.length,
      },
      {
        header: 'Actions',
        cell: ({ row }) => (
          <div className="flex justify-end space-x-2">
            <Button asChild variant="outline">
              <Link href={`/o/${organisation.url}/settings/groups/${row.original.id}`}>Manage</Link>
            </Button>

            <OrganisationGroupDeleteDialog
              organisationGroupId={row.original.id}
              organisationGroupName={row.original.name ?? ''}
              trigger={
                <Button variant="destructive" title="Remove organisation group">
                  Delete
                </Button>
              }
            />
          </div>
        ),
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)['data'][number]>>;
  }, []);

  return (
    <RefreshProvider refresh={refetch}>
      <DataTable
        columns={columns}
        data={results.data}
        perPage={results.perPage}
        currentPage={results.currentPage}
        totalPages={results.totalPages}
        onPaginationChange={onPaginationChange}
      >
        {(table) =>
          results.totalPages > 1 && <DataTablePagination additionalInformation="VisibleCount" table={table} />
        }
      </DataTable>
    </RefreshProvider>
  );
};
