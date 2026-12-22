import { EXTENDED_TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { ZUrlSearchParamsSchema } from "@graffiti/shared/types/search-params.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { extractInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { isTeamRoleWithinUserHierarchy } from "@graffiti/shared/utils/teams.ts";
import { Avatar, AvatarFallback, AvatarImage } from "@graffiti/ui/primitives/avatar";
import { ListPagination } from "@graffiti/ui/primitives/data-table-pagination";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@graffiti/ui/primitives/dropdown-menu";
import { EmptyNote } from "@graffiti/ui/primitives/empty-note";
import {
  ListRow,
  ListRowMenuButton,
  PlaceholderRows,
  RowList,
} from "@graffiti/ui/primitives/row-list";
import { useSession } from "@graffiti/ui/providers/session";
import { Stack } from "@mantine/core";
import { MagnifyingGlassIcon, PencilSimpleIcon, TrashIcon } from "@phosphor-icons/react";
import { Suspense } from "react";
import { useListView, useRequest, useView, useViews } from "react-fate";

import { useRefetchOnTeamDataChange } from "~/client/team/team-data-changed";
import {
  TeamMemberListView,
  TeamMemberView,
  TeamMembersPageView,
  teamMembersRequest,
} from "~/client/team/views";

import { useSearchParams } from "../url/use-search-params";
import { useUpdateSearchParams } from "../url/use-update-search-params";
import { TeamMemberDeleteDialog } from "./team-member-delete-dialog";
import type { TeamMemberDeleteDisableReason } from "./team-member-delete-dialog";
import { TeamMemberUpdateDialog } from "./team-member-update-dialog";
import { useCurrentTeam } from "./team-provider";

import classes from "../ui/tables.module.css";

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

  const { user } = useSession();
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
  const getDeleteDisableReason = (member: TeamMemberRow): TeamMemberDeleteDisableReason | null => {
    if (team.ownerUserId === member.userId) {
      return "TEAM_OWNER";
    }

    if (user.id === member.userId) {
      return "SELF";
    }

    if (!isTeamRoleWithinUserHierarchy(team.currentTeamRole, member.teamRole)) {
      return "HIGHER_ROLE";
    }

    return null;
  };

  return (
    <Stack gap="xl">
      {members.length === 0 ? (
        <EmptyNote icon={MagnifyingGlassIcon} bordered>
          No results found
        </EmptyNote>
      ) : (
        <RowList bordered data-testid="team-members-list">
          {members.map((member) => (
            <ListRow
              key={member.id}
              mark={
                <Avatar size={28}>
                  {member.avatarImageId && (
                    <AvatarImage src={formatAvatarUrl(member.avatarImageId)} />
                  )}
                  <AvatarFallback>
                    {member.name
                      ? extractInitials(member.name)
                      : member.email.slice(0, 1).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              }
              title={member.name || member.email}
              summary={member.name ? member.email : undefined}
              time={EXTENDED_TEAM_MEMBER_ROLE_MAP[member.teamRole]}
              end={
                <TeamMemberActions
                  member={member}
                  deleteDisableReason={getDeleteDisableReason(member)}
                  isUpdateDisabled={
                    team.ownerUserId === member.userId ||
                    !isTeamRoleWithinUserHierarchy(team.currentTeamRole, member.teamRole)
                  }
                />
              }
            />
          ))}
        </RowList>
      )}

      <ListPagination
        visibleCount={results.data.length}
        currentPage={results.currentPage}
        perPage={results.perPage}
        totalPages={results.totalPages}
        onPaginationChange={onPaginationChange}
      />
    </Stack>
  );
};

type TeamMemberActionsProps = {
  member: TeamMemberRow;
  deleteDisableReason: TeamMemberDeleteDisableReason | null;
  isUpdateDisabled: boolean;
};

const TeamMemberActions = ({
  member,
  deleteDisableReason,
  isUpdateDisabled,
}: TeamMemberActionsProps) => {
  const team = useCurrentTeam();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <ListRowMenuButton label={member.name || member.email} />
      </DropdownMenuTrigger>

      <DropdownMenuContent className={classes.menu} align="end" forceMount>
        <DropdownMenuLabel>Actions</DropdownMenuLabel>

        <TeamMemberUpdateDialog
          currentUserTeamRole={team.currentTeamRole}
          teamId={team.id}
          memberId={member.id}
          memberName={member.name ?? ""}
          memberTeamRole={member.teamRole}
          trigger={
            <DropdownMenuItem
              disabled={isUpdateDisabled}
              onSelect={(e) => e.preventDefault()}
              title="Update team member role"
            >
              <PencilSimpleIcon size={14} className={classes.itemIcon} />
              Update role
            </DropdownMenuItem>
          }
        />

        <TeamMemberDeleteDialog
          teamId={team.id}
          teamName={team.name}
          memberId={member.id}
          memberName={member.name ?? ""}
          memberEmail={member.email}
          disableReason={deleteDisableReason}
          trigger={
            <DropdownMenuItem onSelect={(e) => e.preventDefault()} title="Remove team member">
              <TrashIcon size={14} className={classes.itemIcon} />
              Remove
            </DropdownMenuItem>
          }
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const TeamMembersTableSkeleton = () => (
  <RowList bordered>
    <PlaceholderRows rows={3} time />
  </RowList>
);

type TeamMemberRow = {
  id: string;
  userId: number;
  teamRole: TeamMemberRole;
  email: string;
  name: string | null;
};
