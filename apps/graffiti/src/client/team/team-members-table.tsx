import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { ZUrlSearchParamsSchema } from "@graffiti/shared/types/search-params.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { extractInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { Placeholder } from "@graffiti/ui/loading/Placeholder";
import { RowList } from "@graffiti/ui/RowList";
import { ActionIcon, Avatar, Menu, Stack } from "@mantine/core";
import {
  DotsThreeIcon,
  MagnifyingGlassIcon,
  PencilSimpleIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { Suspense, useState } from "react";
import { useListView, useRequest, useView, useViews } from "react-fate";

import { useSession } from "~/client/auth/session";
import { useRefetchOnTeamDataChange } from "~/client/team/team-data-changed";
import {
  TeamMemberListView,
  TeamMemberView,
  TeamMembersPageView,
  teamMembersRequest,
} from "~/client/team/views";
import { ListPagination } from "~/client/ui/data-table-pagination";

import { useSearchParams } from "../url/use-search-params";
import { useUpdateSearchParams } from "../url/use-update-search-params";
import { TeamMemberDeleteDialog } from "./team-member-delete-dialog";
import type { TeamMemberDeleteDisableReason } from "./team-member-delete-dialog";
import { TeamMemberUpdateDialog } from "./team-member-update-dialog";
import { useCurrentTeam } from "./team-provider";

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

  const getDeleteDisableReason = (member: TeamMemberRow): TeamMemberDeleteDisableReason | null => {
    if (team.ownerUserId === member.userId) {
      return "TEAM_OWNER";
    }

    if (user.id === member.userId) {
      return "SELF";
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
                <Avatar size={28} src={formatAvatarUrl(member.avatarImageId)}>
                  {member.name
                    ? extractInitials(member.name)
                    : member.email.slice(0, 1).toUpperCase()}
                </Avatar>
              }
              title={member.name || member.email}
              summary={member.name ? member.email : undefined}
              time={TEAM_MEMBER_ROLE_MAP[member.teamRole]}
              end={
                <TeamMemberActions
                  member={member}
                  deleteDisableReason={getDeleteDisableReason(member)}
                  isUpdateDisabled={team.ownerUserId === member.userId}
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
  const [isUpdateOpen, setIsUpdateOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  return (
    <>
      <Menu position="bottom-end" width={208}>
        <Menu.Target>
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={`More for ${member.name || member.email}`}
          >
            <DotsThreeIcon size={18} weight="bold" />
          </ActionIcon>
        </Menu.Target>

        <Menu.Dropdown>
          <Menu.Label>Actions</Menu.Label>
          <Menu.Item
            leftSection={<PencilSimpleIcon size={14} />}
            disabled={isUpdateDisabled}
            title="Update team member role"
            onClick={() => setIsUpdateOpen(true)}
          >
            Update role
          </Menu.Item>
          <Menu.Item
            leftSection={<TrashIcon size={14} />}
            title="Remove team member"
            onClick={() => setIsDeleteOpen(true)}
          >
            Remove
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>

      <TeamMemberUpdateDialog
        teamId={team.id}
        memberId={member.id}
        memberName={member.name ?? ""}
        memberTeamRole={member.teamRole}
        open={isUpdateOpen}
        onOpenChange={setIsUpdateOpen}
      />

      <TeamMemberDeleteDialog
        teamId={team.id}
        teamName={team.name}
        memberId={member.id}
        memberName={member.name ?? ""}
        memberEmail={member.email}
        disableReason={deleteDisableReason}
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
      />
    </>
  );
};

const TeamMembersTableSkeleton = () => (
  <Placeholder>
    <RowList bordered placeholder={{ rows: 3, time: true }} />
  </Placeholder>
);

type TeamMemberRow = {
  id: string;
  userId: number;
  teamRole: TeamMemberRole;
  email: string;
  name: string | null;
};
