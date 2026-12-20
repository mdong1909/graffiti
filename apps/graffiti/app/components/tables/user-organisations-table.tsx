import { useSession } from '@graffiti/lib/client-only/providers/session';
import { NEXT_PUBLIC_WEBAPP_URL } from '@graffiti/lib/constants/app';
import { ORGANISATION_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/organisations-translations';
import { formatAvatarUrl } from '@graffiti/lib/utils/avatars';
import { canExecuteOrganisationAction } from '@graffiti/lib/utils/organisations';
import { trpc } from '@graffiti/trpc/react';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
import { Button } from '@graffiti/ui/primitives/button';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import { TableCell } from '@graffiti/ui/primitives/table';
import { useMemo } from 'react';
import { Link } from 'react-router';

import { formatDate } from '@graffiti/lib/utils/format-date';
import { OrganisationLeaveDialog } from '../dialogs/organisation-leave-dialog';

export const UserOrganisationsTable = () => {
  const { user, organisations } = useSession();

  const { data, isLoading, isLoadingError } = trpc.organisation.getMany.useQuery(undefined, {
    initialData: organisations.map((org) => ({
      ...org,
      currentMemberId: '', // Unsed dummy data.
    })),
  });

  const results = {
    data: data || [],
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
          <Link to={`/o/${row.original.url}`} preventScrollReset={true}>
            <AvatarWithText
              avatarSrc={formatAvatarUrl(row.original.avatarImageId)}
              avatarClass="h-12 w-12"
              avatarFallback={row.original.name.slice(0, 1).toUpperCase()}
              primaryText={<span className="font-semibold text-foreground/80">{row.original.name}</span>}
              secondaryText={`${NEXT_PUBLIC_WEBAPP_URL()}/o/${row.original.url}`}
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
                <Link to={`/o/${row.original.url}/settings/general`}>Manage</Link>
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
    <div>
      <DataTable
        columns={columns}
        data={results.data}
        perPage={results.perPage}
        currentPage={results.currentPage}
        totalPages={results.totalPages}
        error={{
          enable: isLoadingError,
        }}
        skeleton={{
          enable: isLoading,
          rows: 3,
          component: (
            <>
              <TableCell className="w-1/3 py-4 pr-4">
                <div className="flex w-full flex-row items-center">
                  <Skeleton className="h-12 w-12 flex-shrink-0 rounded-full" />

                  <div className="ml-2 flex flex-grow flex-col">
                    <Skeleton className="h-4 w-1/2 max-w-[8rem]" />
                    <Skeleton className="mt-1 h-4 w-2/3 max-w-[12rem]" />
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-12 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-20 rounded-full" />
              </TableCell>
              <TableCell>
                <div className="flex flex-row justify-end space-x-2">
                  <Skeleton className="h-10 w-20 rounded" />
                  <Skeleton className="h-10 w-16 rounded" />
                </div>
              </TableCell>
            </>
          ),
        }}
      />
    </div>
  );
};
