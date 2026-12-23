import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { Placeholder } from "@graffiti/ui/loading/Placeholder";
import { SkeletonLine } from "@graffiti/ui/loading/Skeletons";
import { RowList } from "@graffiti/ui/RowList";
import { Avatar, Button, Stack } from "@mantine/core";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { Suspense } from "react";
import { useListView, useRequest, useView, useViews } from "react-fate";

import { useSession } from "~/client/auth/session";
import { ListPagination } from "~/client/ui/data-table-pagination";
import { useSearchParams } from "~/client/url/use-search-params";
import { useUpdateSearchParams } from "~/client/url/use-update-search-params";
import { parseTeamTableSearchParams } from "~/shared/team-table-search-params";

import { TeamSummaryListView, TeamSummaryView, TeamsPageView, teamsRequest } from "./views";

export const UserTeamsTable = () => (
  <Suspense fallback={<UserTeamsSkeleton />}>
    <LoadedUserTeamsTable />
  </Suspense>
);

const useUserTeamsRequest = () => {
  const [searchParams] = useSearchParams();

  return teamsRequest(parseTeamTableSearchParams(searchParams));
};

const LoadedUserTeamsTable = () => {
  const request = useUserTeamsRequest();

  const { teams: teamsPageRef } = useRequest(request);

  const teamsPage = useView(TeamsPageView, teamsPageRef);
  const [items = []] = useListView(TeamSummaryListView, teamsPage?.teams);
  const teams = useViews(
    TeamSummaryView,
    items.map(({ node }) => node),
  );

  return (
    <UserTeamsList
      teams={teams}
      perPage={teamsPage?.perPage}
      currentPage={teamsPage?.currentPage}
      totalPages={teamsPage?.totalPages}
    />
  );
};

type UserTeamsListProps = {
  teams: ReadonlyArray<TTeamRow>;
  perPage?: number;
  currentPage?: number;
  totalPages?: number;
};

const UserTeamsList = ({
  teams,
  perPage = 10,
  currentPage = 1,
  totalPages = 1,
}: UserTeamsListProps) => {
  const { user } = useSession();
  const updateSearchParams = useUpdateSearchParams();

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  return (
    <Stack gap="xl">
      {teams.length === 0 ? (
        <EmptyNote icon={MagnifyingGlassIcon} bordered>
          No results found
        </EmptyNote>
      ) : (
        <RowList bordered data-testid="user-teams-list">
          {teams.map((team) => (
            <ListRow
              key={team.id}
              href="/"
              mark={
                <Avatar
                  size={28}
                  src={team.avatarImageId ? formatAvatarUrl(team.avatarImageId) : null}
                >
                  {team.name.slice(0, 1).toUpperCase()}
                </Avatar>
              }
              title={team.name}
              time={
                team.ownerUserId === user.id ? "Owner" : TEAM_MEMBER_ROLE_MAP[team.currentTeamRole]
              }
              end={
                hasPermission(team.currentTeamRole, "estate.manage") && (
                  <Button variant="default" size="xs" component={Link} href="/settings/general">
                    Manage
                  </Button>
                )
              }
            />
          ))}
        </RowList>
      )}

      {totalPages > 1 && (
        <ListPagination
          visibleCount={teams.length}
          currentPage={currentPage}
          perPage={perPage}
          totalPages={totalPages}
          onPaginationChange={onPaginationChange}
        />
      )}
    </Stack>
  );
};

const UserTeamsSkeleton = () => (
  <Placeholder>
    <RowList
      bordered
      placeholder={{ rows: 3, time: true, end: <SkeletonLine width={120} height={30} /> }}
    />
  </Placeholder>
);

type TTeamRow = {
  id: number;
  name: string;
  avatarImageId: string | null;
  ownerUserId: number;
  currentTeamRole: TeamMemberRole;
};
