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
import { TableCell } from '@graffiti/ui/primitives/table';
import { Group, Skeleton, Stack, Text } from '@mantine/core';
import { Link } from '@void/react';
import { Suspense, useCallback, useMemo } from 'react';
import { useListView, useRefetch, useRequest, useView, useViews } from 'react-fate';

import { useSearchParams } from '~/client/use-search-params';
import { useUpdateSearchParams } from '~/client/use-update-search-params';
import { parseTeamTableSearchParams } from '~/shared/team-table-search-params';

import classes from './tables.module.css';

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
              avatarClass={classes.avatarLarge}
              avatarFallback={row.original.name.slice(0, 1).toUpperCase()}
              primaryText={
                <Text span fw={600} inherit>
                  {row.original.name}
                </Text>
              }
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
          <Group justify="flex-end" gap="xs" wrap="nowrap">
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
          </Group>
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
            <TableCell className={classes.skeletonCellThird}>
              <Group w="100%" gap={0} wrap="nowrap">
                <Skeleton h={48} w={48} circle className={classes.noShrink} />

                <Stack ml="xs" gap={0} flex={1}>
                  <Skeleton h={16} w="50%" maw={128} />
                  <Skeleton mt={4} h={16} w="67%" maw={192} />
                </Stack>
              </Group>
            </TableCell>
            <TableCell>
              <Skeleton h={16} w={48} radius="xl" />
            </TableCell>
            <TableCell>
              <Skeleton h={16} w={80} radius="xl" />
            </TableCell>
            <TableCell>
              <Group justify="flex-end" gap="xs" wrap="nowrap">
                <Skeleton h={40} w={80} radius="sm" />
                <Skeleton h={40} w={64} radius="sm" />
              </Group>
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
