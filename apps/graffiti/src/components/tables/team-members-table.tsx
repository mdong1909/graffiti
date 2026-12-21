import { EXTENDED_TEAM_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/teams-translations';
import { ZUrlSearchParamsSchema } from '@graffiti/lib/types/search-params';
import { extractInitials } from '@graffiti/lib/utils/recipient-formatter';
import { isTeamRoleWithinUserHierarchy } from '@graffiti/lib/utils/teams';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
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
import { EditIcon, MoreHorizontal, Trash2Icon } from 'lucide-react';
import { Suspense } from 'react';
import { useListView, useRequest, useView, useViews } from 'react-fate';
import { useSearchParams } from '../../../src/client/use-search-params';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';

import { useRefetchOnTeamDataChange } from '~/client/team/team-data-changed';
import { TeamMemberListView, TeamMemberView, TeamMembersPageView, teamMembersRequest } from '~/client/team/views';
import { useCurrentTeam } from '~/providers/team';

import { TeamMemberDeleteDialog } from '../dialogs/team-member-delete-dialog';
import type { TeamMemberDeleteDisableReason } from '../dialogs/team-member-delete-dialog';
import { TeamMemberUpdateDialog } from '../dialogs/team-member-update-dialog';

export const TeamMembersTable = () => {
  return (
    <Suspense fallback={<TeamMembersTableSkeleton />}>
      <TeamMembersTableContent />
    </Suspense>
  );
};

const TeamMembersTableContent = () => {
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const team = useCurrentTeam();

  const parsedSearchParams = ZUrlSearchParamsSchema.parse(Object.fromEntries(searchParams ?? []));

  const membersRequest = teamMembersRequest({
    teamId: team.id,
    query: parsedSearchParams.query,
    page: parsedSearchParams.page,
    perPage: parsedSearchParams.perPage,
  });

  const { teamMembers: membersPageRef } = useRequest(membersRequest);

  useRefetchOnTeamDataChange(membersRequest);

  const membersPage = useView(TeamMembersPageView, membersPageRef);
  const [memberItems = []] = useListView(TeamMemberListView, membersPage?.members);
  const members = useViews(
    TeamMemberView,
    memberItems.map(({ node }) => node),
  );

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const results = {
    data: [...members],
    perPage: membersPage?.perPage ?? 10,
    currentPage: membersPage?.currentPage ?? 1,
    totalPages: membersPage?.totalPages ?? 1,
  };

  // The owner cannot be removed, and nobody can act on a role above their own.
  const getDeleteDisableReason = (member: (typeof results)['data'][number]): TeamMemberDeleteDisableReason | null => {
    if (team.ownerUserId === member.userId) {
      return 'TEAM_OWNER';
    }

    if (!isTeamRoleWithinUserHierarchy(team.currentTeamRole, member.teamRole)) {
      return 'HIGHER_ROLE';
    }

    return null;
  };

  const columns = [
    {
      header: 'Team Member',
      cell: ({ row }) => {
        const avatarFallbackText = row.original.name
          ? extractInitials(row.original.name)
          : row.original.email.slice(0, 1).toUpperCase();

        return (
          <AvatarWithText
            avatarClass="h-12 w-12"
            avatarFallback={avatarFallbackText}
            primaryText={<span className="font-semibold text-foreground/80">{row.original.name}</span>}
            secondaryText={row.original.email}
          />
        );
      },
    },
    {
      header: 'Role',
      accessorKey: 'role',
      cell: ({ row }) => EXTENDED_TEAM_MEMBER_ROLE_MAP[row.original.teamRole],
    },
    {
      header: 'Actions',
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger>
            <MoreHorizontal className="h-5 w-5 text-muted-foreground" />
          </DropdownMenuTrigger>

          <DropdownMenuContent className="w-52" align="start" forceMount>
            <DropdownMenuLabel>Actions</DropdownMenuLabel>

            <TeamMemberUpdateDialog
              currentUserTeamRole={team.currentTeamRole}
              teamId={team.id}
              memberId={row.original.id}
              memberName={row.original.name ?? ''}
              memberTeamRole={row.original.teamRole}
              trigger={
                <DropdownMenuItem
                  disabled={
                    team.ownerUserId === row.original.userId ||
                    !isTeamRoleWithinUserHierarchy(team.currentTeamRole, row.original.teamRole)
                  }
                  onSelect={(e) => e.preventDefault()}
                  title="Update team member role"
                >
                  <EditIcon className="mr-2 h-4 w-4" />
                  Update role
                </DropdownMenuItem>
              }
            />

            <TeamMemberDeleteDialog
              teamId={team.id}
              teamName={team.name}
              memberId={row.original.id}
              memberName={row.original.name ?? ''}
              memberEmail={row.original.email}
              disableReason={getDeleteDisableReason(row.original)}
              trigger={
                <DropdownMenuItem onSelect={(e) => e.preventDefault()} title="Remove team member">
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

  return (
    <div className="space-y-8">
      <DataTable
        columns={columns}
        data={results.data}
        perPage={results.perPage}
        currentPage={results.currentPage}
        totalPages={results.totalPages}
        onPaginationChange={onPaginationChange}
      >
        {(table) => <DataTablePagination additionalInformation="VisibleCount" table={table} />}
      </DataTable>
    </div>
  );
};

const TeamMembersTableSkeleton = () => {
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
              <Skeleton className="h-4 w-6 rounded-full" />
            </TableCell>
          </>
        ),
      }}
    />
  );
};
