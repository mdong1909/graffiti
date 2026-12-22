import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { TeamType } from "@graffiti/shared/records/enums.ts";
import { ZUrlSearchParamsSchema } from "@graffiti/shared/types/search-params.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Avatar, AvatarFallback } from "@graffiti/ui/primitives/avatar";
import { Badge } from "@graffiti/ui/primitives/badge";
import { ListPagination } from "@graffiti/ui/primitives/data-table-pagination";
import { EmptyNote } from "@graffiti/ui/primitives/empty-note";
import { ListRow, PlaceholderRows, RowList } from "@graffiti/ui/primitives/row-list";
import { Stack } from "@mantine/core";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useListView, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";

import {
  AdminUserTeamListView,
  AdminUserTeamView,
  AdminUserTeamsPageView,
  adminUserTeamsRequest,
} from "~/client/admin/users-views";

import { useSearchParams } from "../../../src/client/use-search-params";
import { useUpdateSearchParams } from "../../../src/client/use-update-search-params";

type AdminUserTeamsTableProps = {
  userId: number;
};

export const AdminUserTeamsTable = ({ userId }: AdminUserTeamsTableProps) => {
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const parsedSearchParams = ZUrlSearchParamsSchema.parse(Object.fromEntries(searchParams ?? []));

  const { adminUserTeams: teamsPageRef } = usePageRequest(
    adminUserTeamsRequest({
      userId,
      query: parsedSearchParams.query,
      page: parsedSearchParams.page,
      perPage: parsedSearchParams.perPage,
    }),
  );

  const teamsPage = useView(AdminUserTeamsPageView, teamsPageRef);
  const [items = []] = useListView(AdminUserTeamListView, teamsPage?.teams);
  const teams = useViews(
    AdminUserTeamView,
    items.map(({ node }) => node),
  );

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const results = {
    perPage: teamsPage?.perPage ?? 10,
    currentPage: teamsPage?.currentPage ?? 1,
    totalPages: teamsPage?.totalPages ?? 1,
  };

  return (
    <Stack gap="xl">
      {teams.length === 0 ? (
        <EmptyNote icon={MagnifyingGlassIcon} bordered>
          No results found
        </EmptyNote>
      ) : (
        <RowList bordered data-testid="admin-user-teams-list">
          {teams.map((team) => (
            <ListRow
              key={team.id}
              href={`/admin/teams/${team.teamId}`}
              component={Link}
              mark={
                <Avatar size={28}>
                  <AvatarFallback>{team.name.slice(0, 1).toUpperCase()}</AvatarFallback>
                </Avatar>
              }
              title={team.name}
              summary={`${team.type === TeamType.PERSONAL ? "Personal team" : "Team"} · ${team.url} · id ${team.teamId}`}
              time={formatDate(team.createdAt)}
              status={
                <Badge variant="neutral" size="small">
                  {TEAM_MEMBER_ROLE_MAP[team.teamRole]}
                </Badge>
              }
            />
          ))}
        </RowList>
      )}

      {results.totalPages > 1 && (
        <ListPagination
          visibleCount={teams.length}
          currentPage={results.currentPage}
          perPage={results.perPage}
          totalPages={results.totalPages}
          onPaginationChange={onPaginationChange}
        />
      )}
    </Stack>
  );
};

/** What the user's teams draw while they load, inside the page's `Suspense`. */
export const AdminUserTeamsTableSkeleton = () => (
  <RowList bordered>
    <PlaceholderRows rows={3} time />
  </RowList>
);
