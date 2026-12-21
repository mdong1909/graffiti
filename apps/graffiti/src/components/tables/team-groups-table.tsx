import { EXTENDED_TEAM_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/teams-translations';
import { ZUrlSearchParamsSchema } from '@graffiti/lib/types/search-params';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { DataTablePagination } from '@graffiti/ui/primitives/data-table-pagination';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@graffiti/ui/primitives/dropdown-menu';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import { TableCell } from '@graffiti/ui/primitives/table';
import { EditIcon, MoreHorizontalIcon, Trash2Icon } from 'lucide-react';
import { Suspense, useMemo } from 'react';
import { useListView, useView, useViews } from 'react-fate';
import type { FatePageMode } from 'void-fate/react';
import { usePageRequest } from 'void-fate/react';
import { useSearchParams } from '../../../src/client/use-search-params';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';

import { useRefetchOnTeamDataChange } from '~/client/team/team-data-changed';
import { customTeamGroupsRequest, TeamGroupListView, TeamGroupView, TeamGroupsPageView } from '~/client/team/views';
import { useCurrentTeam } from '~/providers/team';

import { TeamGroupDeleteDialog } from '../dialogs/team-group-delete-dialog';
import { TeamGroupUpdateDialog } from '../dialogs/team-group-update-dialog';

export const TeamGroupsTable = ({ mode }: { mode: FatePageMode }) => {
  return (
    <Suspense fallback={<TeamGroupsTableSkeleton />}>
      <TeamGroupsTableContent mode={mode} />
    </Suspense>
  );
};

const TeamGroupsTableContent = ({ mode }: { mode: FatePageMode }) => {
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();
  const team = useCurrentTeam();

  const parsedSearchParams = ZUrlSearchParamsSchema.parse(Object.fromEntries(searchParams ?? []));

  const request = customTeamGroupsRequest(team.id, parsedSearchParams);

  const { teamGroups: pageRef } = usePageRequest(request, { mode });

  useRefetchOnTeamDataChange(request);

  const groupsPage = useView(TeamGroupsPageView, pageRef);
  const [items = []] = useListView(TeamGroupListView, groupsPage?.groups);
  const groups = useViews(
    TeamGroupView,
    items.map(({ node }) => node),
  ).map((group) => ({
    ...group,
    memberCount: group.members.items.length,
  }));

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const results = {
    data: groups,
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
        accessorKey: 'teamRole',
        cell: ({ row }) => EXTENDED_TEAM_MEMBER_ROLE_MAP[row.original.teamRole],
      },
      {
        header: 'Members',
        accessorKey: 'memberCount',
        cell: ({ row }) => row.original.memberCount,
      },
      {
        header: 'Actions',
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger>
              <MoreHorizontalIcon className="h-5 w-5 text-muted-foreground" />
            </DropdownMenuTrigger>

            <DropdownMenuContent className="w-52" align="start" forceMount>
              <DropdownMenuLabel>Actions</DropdownMenuLabel>

              <TeamGroupUpdateDialog
                teamGroupId={row.original.id}
                teamGroupName={row.original.name ?? ''}
                teamGroupRole={row.original.teamRole}
                trigger={
                  <DropdownMenuItem onSelect={(e) => e.preventDefault()} title="Update team group role">
                    <EditIcon className="mr-2 h-4 w-4" />
                    Update role
                  </DropdownMenuItem>
                }
              />

              <TeamGroupDeleteDialog
                teamGroupId={row.original.id}
                teamGroupName={row.original.name ?? ''}
                teamGroupRole={row.original.teamRole}
                trigger={
                  <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                    <Trash2Icon className="mr-2 h-4 w-4" />
                    Remove
                  </DropdownMenuItem>
                }
              />
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)['data'][number]>>;
  }, []);

  return (
    <DataTable
      columns={columns}
      data={results.data}
      perPage={results.perPage}
      currentPage={results.currentPage}
      totalPages={results.totalPages}
      onPaginationChange={onPaginationChange}
      emptyState={
        <div className="flex h-60 flex-col items-center justify-center gap-y-4 text-muted-foreground/60">
          <p>No team groups found</p>
        </div>
      }
    >
      {(table) => results.totalPages > 1 && <DataTablePagination additionalInformation="VisibleCount" table={table} />}
    </DataTable>
  );
};

const TeamGroupsTableSkeleton = () => {
  return (
    <DataTable
      columns={[]}
      data={[]}
      perPage={10}
      currentPage={1}
      totalPages={1}
      skeleton={{
        enable: true,
        rows: 3,
        component: (
          <>
            <TableCell className="w-1/2 py-4 pr-4">
              <div className="flex w-full flex-row items-center">
                <Skeleton className="h-12 w-12 flex-shrink-0 rounded-full" />

                <div className="ml-2 flex flex-grow flex-col">
                  <Skeleton className="h-4 w-1/3 max-w-[8rem]" />
                  <Skeleton className="mt-1 h-4 w-1/2 max-w-[12rem]" />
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
              <Skeleton className="h-4 w-6 rounded-full" />
            </TableCell>
          </>
        ),
      }}
    />
  );
};
