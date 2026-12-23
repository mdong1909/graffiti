import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { ZUrlSearchParamsSchema } from "@graffiti/shared/types/search-params.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Badge } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { Placeholder } from "@graffiti/ui/loading/Placeholder";
import { RowList } from "@graffiti/ui/RowList";
import { Stack, Avatar } from "@mantine/core";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useListView, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";

import {
  AdminUserTeamListView,
  AdminUserTeamView,
  AdminUserTeamsPageView,
  adminUserTeamsRequest,
} from "~/client/admin/users-views";
import { ListPagination } from "~/client/ui/data-table-pagination";

import { useSearchParams } from "../url/use-search-params";
import { useUpdateSearchParams } from "../url/use-update-search-params";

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
              mark={<Avatar size={28}>{team.name.slice(0, 1).toUpperCase()}</Avatar>}
              title={team.name}
              summary={`${team.url} · id ${team.teamId}`}
              time={formatDate(team.createdAt)}
              status={
                <Badge tone="neutral" size="xs">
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
  <Placeholder>
    <RowList bordered placeholder={{ rows: 3, time: true }} />
  </Placeholder>
);
