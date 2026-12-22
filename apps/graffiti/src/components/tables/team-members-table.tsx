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
import { TableCell } from '@graffiti/ui/primitives/table';
import { Group, Skeleton, Stack, Text } from '@mantine/core';
import { DotsThreeIcon, PencilSimpleIcon, TrashIcon } from '@phosphor-icons/react';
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
import classes from './tables.module.css';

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
            avatarClass={classes.avatarLarge}
            avatarFallback={avatarFallbackText}
            primaryText={
              <Text span fw={600} inherit>
                {row.original.name}
              </Text>
            }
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
            <DotsThreeIcon size={20} className={classes.dimmedIcon} />
          </DropdownMenuTrigger>

          <DropdownMenuContent className={classes.menu} align="start" forceMount>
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
                  <PencilSimpleIcon size={16} className={classes.itemIcon} />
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
                  <TrashIcon size={16} className={classes.itemIcon} />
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
    <Stack gap="xl">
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
    </Stack>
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
            <TableCell className={classes.skeletonCellHalf}>
              <Group w="100%" gap={0} wrap="nowrap">
                <Skeleton h={48} w={48} circle className={classes.noShrink} />

                <Stack ml="xs" gap={0} flex={1}>
                  <Skeleton h={16} w="33%" maw={128} />
                  <Skeleton mt={4} h={16} w="50%" maw={192} />
                </Stack>
              </Group>
            </TableCell>
            <TableCell>
              <Skeleton h={16} w={48} radius="xl" />
            </TableCell>
            <TableCell>
              <Skeleton h={16} w={24} radius="xl" />
            </TableCell>
          </>
        ),
      }}
    />
  );
};
