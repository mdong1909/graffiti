import type { TeamMemberRole } from '@graffiti/db/enums';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { getAppUrl } from '@graffiti/lib/constants/app';
import { TEAM_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/teams-translations';
import { formatAvatarUrl } from '@graffiti/lib/utils/avatars';
import { formatDate } from '@graffiti/lib/utils/format-date';
import { canExecuteTeamAction } from '@graffiti/lib/utils/teams';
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

import { useSearchParams } from '~/client/use-search-params';
import { useUpdateSearchParams } from '~/client/use-update-search-params';
import { parseTeamTableSearchParams } from '~/shared/team-table-search-params';

import { TeamSummaryListView, TeamSummaryView, TeamsPageView, teamsRequest } from '../../client/team/views';
import { TeamLeaveDialog } from '../dialogs/team-leave-dialog';

export const UserTeamsTable = () => (
  <Suspense fallback={<TeamsDataTable teams={[]} isLoading onTeamLeft={ignoreTeamLeft} />}>
    <LoadedUserTeamsTable />
  </Suspense>
);

/**
 * The viewer's teams request for the current search params. The create dialog refetches the same request so the
 * table shows a new team.
 */
export const useUserTeamsRequest = () => {
  const [searchParams] = useSearchParams();

  return teamsRequest(parseTeamTableSearchParams(searchParams));
};

const LoadedUserTeamsTable = () => {
  const request = useUserTeamsRequest();

  const { teams: teamsPageRef } = useRequest(request);
  const refetch = useRefetch(request);
  const onTeamLeft = useCallback(() => void refetch(), [refetch]);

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
      onTeamLeft={onTeamLeft}
    />
  );
};

type TeamsDataTableProps = {
  teams: ReadonlyArray<TTeamRow>;
  perPage?: number;
  currentPage?: number;
  totalPages?: number;
  isLoading?: boolean;
  onTeamLeft: () => void;
};

const TeamsDataTable = ({
  teams,
  perPage = 10,
  currentPage = 1,
  totalPages = 1,
  isLoading = false,
  onTeamLeft,
}: TeamsDataTableProps) => {
  const { user } = useSession();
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
        header: 'Role',
        accessorKey: 'currentTeamRole',
        cell: ({ row }) =>
          row.original.ownerUserId === user.id ? 'Owner' : TEAM_MEMBER_ROLE_MAP[row.original.currentTeamRole],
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
            {canExecuteTeamAction('MANAGE_TEAM', row.original.currentTeamRole) && (
              <Button variant="outline" asChild>
                <Link href={`/t/${row.original.url}/settings/general`}>Manage</Link>
              </Button>
            )}

            <TeamLeaveDialog
              teamId={row.original.id}
              teamName={row.original.name}
              teamAvatarImageId={row.original.avatarImageId}
              role={row.original.currentTeamRole}
              onLeft={onTeamLeft}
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
    ] satisfies Array<DataTableColumnDef<TTeamRow>>;
  }, [onTeamLeft, user.id]);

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

const ignoreTeamLeft = () => undefined;

type TTeamRow = {
  id: number;
  name: string;
  url: string;
  avatarImageId: string | null;
  ownerUserId: number;
  currentTeamRole: TeamMemberRole;
  createdAt: string;
};
