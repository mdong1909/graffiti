import { useSession } from '@graffiti/lib/client-only/providers/session';
import { getAppUrl } from '@graffiti/lib/constants/app';
import { ORGANISATION_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/organisations-translations';
import { formatAvatarUrl } from '@graffiti/lib/utils/avatars';
import { canExecuteOrganisationAction } from '@graffiti/lib/utils/organisations';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
import { Button } from '@graffiti/ui/primitives/button';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { Link } from '@void/react';
import { useMemo } from 'react';
import { useRefetch, useView } from 'react-fate';
import { usePageRequest } from 'void-fate/react';
import { RefreshProvider } from '~/client/fate/refresh-context';
import { OrganisationListView, organisationsRequest } from '~/client/organisation/views';

import { formatDate } from '@graffiti/lib/utils/format-date';
import { OrganisationLeaveDialog } from '../dialogs/organisation-leave-dialog';

export const UserOrganisationsTable = () => {
  const { user } = useSession();

  const request = organisationsRequest();

  const { organisations: organisationListRef } = usePageRequest(request);
  const refetch = useRefetch(request);
  const organisationList = useView(OrganisationListView, organisationListRef);

  const results = {
    data: (organisationList?.organisations.items ?? []).map(({ node }) => node),
    perPage: 10,
    currentPage: 1,
    totalPages: 1,
  };

  const columns = useMemo(() => {
    return [
      {
        header: 'Organisation',
        accessorKey: 'name',
        cell: ({ row }) => (
          <Link href={`/o/${row.original.url}`} preserveScroll={true}>
            <AvatarWithText
              avatarSrc={formatAvatarUrl(row.original.avatarImageId)}
              avatarClass="h-12 w-12"
              avatarFallback={row.original.name.slice(0, 1).toUpperCase()}
              primaryText={<span className="font-semibold text-foreground/80">{row.original.name}</span>}
              secondaryText={`${getAppUrl()}/o/${row.original.url}`}
            />
          </Link>
        ),
      },
      {
        header: 'Role',
        accessorKey: 'role',
        cell: ({ row }) =>
          row.original.ownerUserId === user.id
            ? 'Owner'
            : ORGANISATION_MEMBER_ROLE_MAP[row.original.currentOrganisationRole],
      },
      {
        header: 'Created At',
        accessorKey: 'createdAt',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        id: 'actions',
        cell: ({ row }) => (
          <div className="flex justify-end space-x-2">
            {canExecuteOrganisationAction('MANAGE_ORGANISATION', row.original.currentOrganisationRole) && (
              <Button variant="outline" asChild>
                <Link href={`/o/${row.original.url}/settings/general`}>Manage</Link>
              </Button>
            )}

            <OrganisationLeaveDialog
              organisationId={row.original.id}
              organisationName={row.original.name}
              organisationAvatarImageId={row.original.avatarImageId}
              role={row.original.currentOrganisationRole}
              trigger={
                <Button
                  variant="destructive"
                  disabled={row.original.ownerUserId === user.id}
                  onSelect={(e) => e.preventDefault()}
                >
                  Leave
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
      />
    </RefreshProvider>
  );
};
