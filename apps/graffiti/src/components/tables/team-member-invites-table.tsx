import { TeamMemberInviteStatus } from '@graffiti/db/enums';
import { TEAM_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/teams-translations';
import { formatDate } from '@graffiti/lib/utils/format-date';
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
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Text } from '@mantine/core';
import { ClockCounterClockwiseIcon, DotsThreeIcon, TrashIcon } from '@phosphor-icons/react';
import { Suspense } from 'react';
import { useFateClient, useRequest, useView } from 'react-fate';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { useRefetchOnTeamDataChange } from '~/client/team/team-data-changed';
import { TeamIdView, TeamMemberInvitesPageView, teamMemberInvitesRequest } from '~/client/team/views';
import { useCurrentTeam } from '~/providers/team';
import { parseTeamTableSearchParams } from '~/shared/team-table-search-params';
import { useSearchParams } from '../../../src/client/use-search-params';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';

import classes from './tables.module.css';

export const TeamMemberInvitesTable = () => (
  <Suspense fallback={<TeamMemberInvitesDataTable rows={[]} perPage={10} currentPage={1} totalPages={1} />}>
    <TeamMemberInvitesTableContent />
  </Suspense>
);

const TeamMemberInvitesTableContent = () => {
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();
  const team = useCurrentTeam();

  const { toast } = useToast();

  const fate = useFateClient();

  const request = teamMemberInvitesRequest({
    teamId: team.id,
    ...parseTeamTableSearchParams(searchParams),
    status: TeamMemberInviteStatus.PENDING,
  });

  const { teamMemberInvites: invitesPageRef } = useRequest(request);
  const refetch = useRefetchOnTeamDataChange(request);
  const invitesPage = useView(TeamMemberInvitesPageView, invitesPageRef);

  const resendTeamMemberInvite = async (input: { teamId: number; invitationId: string }) => {
    try {
      await unwrapMutation(
        fate.mutations.team.resendInvite({
          input,
          view: TeamIdView,
        }),
      );

      toast({
        title: 'Success',
        description: 'Invitation has been resent',
      });
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'Unable to resend invitation. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const deleteTeamMemberInvites = async (input: { teamId: number; invitationIds: Array<string> }) => {
    try {
      await unwrapMutation(
        fate.mutations.team.deleteInvites({
          input,
          view: TeamIdView,
        }),
      );

      toast({
        title: 'Success',
        description: 'Invitation has been deleted',
      });

      await refetch();
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'Unable to delete invitation. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const results = {
    data: (invitesPage?.invites.items ?? []).map(({ node }) => node),
    perPage: invitesPage?.perPage ?? 10,
    currentPage: invitesPage?.currentPage ?? 1,
    totalPages: invitesPage?.totalPages ?? 1,
  };

  const columns = [
    {
      header: 'Team Member',
      cell: ({ row }) => {
        return (
          <AvatarWithText
            avatarClass={classes.avatarLarge}
            avatarFallback={row.original.email.slice(0, 1).toUpperCase()}
            primaryText={
              <Text span fw={600} inherit>
                {row.original.email}
              </Text>
            }
          />
        );
      },
    },
    {
      header: 'Role',
      accessorKey: 'role',
      cell: ({ row }) => TEAM_MEMBER_ROLE_MAP[row.original.role],
    },
    {
      header: 'Invited At',
      accessorKey: 'createdAt',
      cell: ({ row }) => formatDate(row.original.createdAt),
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

            <DropdownMenuItem
              onClick={async () =>
                resendTeamMemberInvite({
                  teamId: team.id,
                  invitationId: row.original.id,
                })
              }
            >
              <ClockCounterClockwiseIcon size={16} className={classes.itemIcon} />
              Resend
            </DropdownMenuItem>

            {isTeamRoleWithinUserHierarchy(team.currentTeamRole, row.original.role) && (
              <DropdownMenuItem
                onClick={async () =>
                  deleteTeamMemberInvites({
                    teamId: team.id,
                    invitationIds: [row.original.id],
                  })
                }
              >
                <TrashIcon size={16} className={classes.itemIcon} />
                Remove
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ] satisfies Array<DataTableColumnDef<(typeof results)['data'][number]>>;

  return (
    <TeamMemberInvitesDataTable
      columns={columns}
      rows={results.data}
      perPage={results.perPage}
      currentPage={results.currentPage}
      totalPages={results.totalPages}
      onPaginationChange={onPaginationChange}
    />
  );
};

const TeamMemberInvitesDataTable = <Row,>({
  columns = [],
  rows,
  perPage,
  currentPage,
  totalPages,
  onPaginationChange,
}: {
  columns?: Array<DataTableColumnDef<Row>>;
  rows: Array<Row>;
  perPage: number;
  currentPage: number;
  totalPages: number;
  onPaginationChange?: (page: number, perPage: number) => void;
}) => (
  <DataTable
    columns={columns}
    data={rows}
    perPage={perPage}
    currentPage={currentPage}
    totalPages={totalPages}
    onPaginationChange={onPaginationChange}
  >
    {(table) => totalPages > 1 && <DataTablePagination additionalInformation="VisibleCount" table={table} />}
  </DataTable>
);
