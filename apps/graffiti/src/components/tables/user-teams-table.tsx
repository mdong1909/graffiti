import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { canExecuteTeamAction } from "@graffiti/shared/utils/teams.ts";
import { Avatar, AvatarFallback, AvatarImage } from "@graffiti/ui/primitives/avatar";
import { Button } from "@graffiti/ui/primitives/button";
import { ListPagination } from "@graffiti/ui/primitives/data-table-pagination";
import { EmptyNote } from "@graffiti/ui/primitives/empty-note";
import { ListRow, PlaceholderRows, RowList } from "@graffiti/ui/primitives/row-list";
import { SkeletonLine } from "@graffiti/ui/primitives/skeletons";
import { useSession } from "@graffiti/ui/providers/session";
import { Stack } from "@mantine/core";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { Suspense, useCallback } from "react";
import { useListView, useRefetch, useRequest, useView, useViews } from "react-fate";

import { useSearchParams } from "~/client/use-search-params";
import { useUpdateSearchParams } from "~/client/use-update-search-params";
import { parseTeamTableSearchParams } from "~/shared/team-table-search-params";

import {
  TeamSummaryListView,
  TeamSummaryView,
  TeamsPageView,
  teamsRequest,
} from "../../client/team/views";
import { TeamLeaveDialog } from "../dialogs/team-leave-dialog";

export const UserTeamsTable = () => (
  <Suspense fallback={<UserTeamsSkeleton />}>
    <LoadedUserTeamsTable />
  </Suspense>
);

/**
 * The viewer's teams request for the current search params. The create dialog refetches the same request so the
 * list shows a new team.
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
    <UserTeamsList
      teams={teams}
      perPage={teamsPage?.perPage}
      currentPage={teamsPage?.currentPage}
      totalPages={teamsPage?.totalPages}
      onTeamLeft={onTeamLeft}
    />
  );
};

type UserTeamsListProps = {
  teams: ReadonlyArray<TTeamRow>;
  perPage?: number;
  currentPage?: number;
  totalPages?: number;
  onTeamLeft: () => void;
};

const UserTeamsList = ({
  teams,
  perPage = 10,
  currentPage = 1,
  totalPages = 1,
  onTeamLeft,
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
              href={`/t/${team.url}`}
              component={Link}
              mark={
                <Avatar size={28}>
                  {team.avatarImageId && <AvatarImage src={formatAvatarUrl(team.avatarImageId)} />}
                  <AvatarFallback>{team.name.slice(0, 1).toUpperCase()}</AvatarFallback>
                </Avatar>
              }
              title={team.name}
              summary={`${getAppUrl()}/t/${team.url}`}
              time={
                team.ownerUserId === user.id ? "Owner" : TEAM_MEMBER_ROLE_MAP[team.currentTeamRole]
              }
              end={
                <>
                  {canExecuteTeamAction("MANAGE_TEAM", team.currentTeamRole) && (
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/t/${team.url}/settings/general`}>Manage</Link>
                    </Button>
                  )}

                  <TeamLeaveDialog
                    teamId={team.id}
                    teamName={team.name}
                    teamAvatarImageId={team.avatarImageId}
                    role={team.currentTeamRole}
                    onLeft={onTeamLeft}
                    trigger={
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={team.ownerUserId === user.id}
                        onSelect={(e) => e.preventDefault()}
                      >
                        Leave
                      </Button>
                    }
                  />
                </>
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
  <RowList bordered>
    <PlaceholderRows rows={3} time end={<SkeletonLine width={120} height={30} />} />
  </RowList>
);

type TTeamRow = {
  id: number;
  name: string;
  url: string;
  avatarImageId: string | null;
  ownerUserId: number;
  currentTeamRole: TeamMemberRole;
};
