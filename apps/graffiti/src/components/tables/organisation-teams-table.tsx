import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { getAppUrl } from '@graffiti/lib/constants/app';
import { ZUrlSearchParamsSchema } from '@graffiti/lib/types/search-params';
import { formatAvatarUrl } from '@graffiti/lib/utils/avatars';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
import { Button } from '@graffiti/ui/primitives/button';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { DataTablePagination } from '@graffiti/ui/primitives/data-table-pagination';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import { TableCell } from '@graffiti/ui/primitives/table';
import { Link } from '@void/react';
import { Suspense, useCallback, useMemo } from 'react';
import { useListView, useRefetch, useRequest, useView, useViews } from 'react-fate';
import { useSearchParams } from '../../../src/client/use-search-params';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';
import { TeamSummaryView, TeamSummaryListView, TeamsPageView, teamsRequest } from '../../client/team/views';

import { formatDate } from '@graffiti/lib/utils/format-date';
import { TeamDeleteDialog } from '../dialogs/team-delete-dialog';

export const OrganisationTeamsTable = () => (
  <Suspense fallback={<TeamsDataTable teams={[]} isLoading onTeamDeleted={ignoreTeamDeleted} />}>
    <LoadedOrganisationTeamsTable />
  </Suspense>
);

/**
 * The organisation's teams request for the current search params. The create dialog refetches the same request so
 * the table shows a new team.
 */
export const useOrganisationTeamsRequest = () => {
  const [searchParams] = useSearchParams();
  const organisation = useCurrentOrganisation();

  const parsedSearchParams = ZUrlSearchParamsSchema.parse(Object.fromEntries(searchParams ?? []));

  return teamsRequest({
    organisationId: organisation.id,
    query: parsedSearchParams.query,
    page: parsedSearchParams.page,
    perPage: parsedSearchParams.perPage,
  });
};

const LoadedOrganisationTeamsTable = () => {
  const request = useOrganisationTeamsRequest();

  const { teams: teamsPageRef } = useRequest(request);
  const refetch = useRefetch(request);
  const onTeamDeleted = useCallback(() => void refetch(), [refetch]);

  const teamsPage = useView(TeamsPageView, teamsPageRef);
  const [items = []] = useListView(TeamSummaryListView, teamsPage?.teams);
  const teams = useViews(
    TeamSummaryView,
    items.map(({ node }) => node),
  );

  return (
    <TeamsDataTable
      teams={teams}
      perPage={teamsPage?.perPage}
      currentPage={teamsPage?.currentPage}
      totalPages={teamsPage?.totalPages}
      onTeamDeleted={onTeamDeleted}
    />
  );
};

type TeamsDataTableProps = {
  teams: ReadonlyArray<TTeamRow>;
  perPage?: number;
  currentPage?: number;
  totalPages?: number;
  isLoading?: boolean;
  onTeamDeleted: () => void;
};

const TeamsDataTable = ({
  teams,
  perPage = 10,
  currentPage = 1,
  totalPages = 1,
  isLoading = false,
  onTeamDeleted,
}: TeamsDataTableProps) => {
  const updateSearchParams = useUpdateSearchParams();

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const results = {
    data: teams,
    perPage,
    currentPage,
    totalPages,
  };

  const columns = useMemo(() => {
    return [
      {
        header: 'Team',
        accessorKey: 'name',
        cell: ({ row }) => (
          <Link href={`/t/${row.original.url}`} preserveScroll={true}>
            <AvatarWithText
              avatarSrc={formatAvatarUrl(row.original.avatarImageId)}
              avatarClass="h-12 w-12"
              avatarFallback={row.original.name.slice(0, 1).toUpperCase()}
              primaryText={<span className="font-semibold text-foreground/80">{row.original.name}</span>}
              secondaryText={`${getAppUrl()}/t/${row.original.url}`}
            />
          </Link>
        ),
      },
      {
        header: 'Created',
        accessorKey: 'createdAt',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        id: 'actions',
        cell: ({ row }) => (
          <div className="flex justify-end space-x-2">
            <Button variant="outline" asChild>
              <Link href={`/t/${row.original.url}/settings/general`}>Manage</Link>
            </Button>

            <TeamDeleteDialog
              teamId={row.original.id}
              teamName={row.original.name}
              onDeleted={onTeamDeleted}
              trigger={
                <Button variant="destructive" onSelect={(e) => e.preventDefault()}>
                  Delete
                </Button>
              }
            />
          </div>
        ),
      },
    ] satisfies Array<DataTableColumnDef<TTeamRow>>;
  }, [onTeamDeleted]);

  return (
    <DataTable
      columns={columns}
      data={[...results.data]}
      perPage={results.perPage}
      currentPage={results.currentPage}
      totalPages={results.totalPages}
      onPaginationChange={onPaginationChange}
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
    >
      {(table) => results.totalPages > 1 && <DataTablePagination additionalInformation="VisibleCount" table={table} />}
    </DataTable>
  );
};

const ignoreTeamDeleted = () => undefined;

type TTeamRow = {
  id: number;
  name: string;
  url: string;
  avatarImageId: string | null;
  createdAt: string;
};
