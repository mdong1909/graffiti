import type { TeamMonthlyStat } from "@db/types";
import { currentMonthlyPeriod } from "@graffiti/shared/monthly-period.ts";
import type { TeamGlobalSettings } from "@graffiti/shared/records/rows.ts";
import { ZUrlSearchParamsSchema } from "@graffiti/shared/types/search-params.ts";
import { view } from "react-fate";

import type {
  AdminResult,
  AdminTeam,
  AdminTeamInvite,
  AdminTeamMember,
  AdminTeamRow,
  AdminTeamsPage,
  TeamStat,
  TeamStatsPage,
} from "../../server/fate/server";

export const AdminResultView = view<AdminResult>()({
  id: true,
});

export const AdminTeamRowView = view<AdminTeamRow>()({
  id: true,
  name: true,
  url: true,
  type: true,
  createdAt: true,
  ownerId: true,
  ownerName: true,
  ownerEmail: true,
});

export const AdminTeamRowListView = {
  items: {
    node: AdminTeamRowView,
  },
} as const;

export const AdminTeamsPageView = view<AdminTeamsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  teams: AdminTeamRowListView,
});

export type TAdminTeamsFilters = {
  query?: string;
  page?: number;
  perPage?: number;
  ownerUserId?: number;
  memberUserId?: number;
};

/**
 * A page of every team, for admins, filtered as the URL and the caller say.
 */
export const adminTeamsRequest = ({
  query,
  page,
  perPage,
  ownerUserId,
  memberUserId,
}: TAdminTeamsFilters) =>
  ({
    adminTeams: {
      args: {
        query,
        page,
        perPage,
        ownerUserId,
        memberUserId,
      },
      view: AdminTeamsPageView,
    },
  }) as const;

export const AdminTeamMemberView = view<AdminTeamMember>()({
  id: true,
  userId: true,
  createdAt: true,
  userName: true,
  userEmail: true,
  teamRole: true,
});

export const AdminTeamMemberListView = {
  items: {
    node: AdminTeamMemberView,
  },
} as const;

export const AdminTeamInviteView = view<AdminTeamInvite>()({
  id: true,
  email: true,
  createdAt: true,
  role: true,
  status: true,
});

export const AdminTeamInviteListView = {
  items: {
    node: AdminTeamInviteView,
  },
} as const;

export const AdminTeamView = view<AdminTeam>()({
  id: true,
  name: true,
  url: true,
  type: true,
  ownerUserId: true,
  createdAt: true,
  teamGlobalSettings: true,
  monthlyStats: true,
  teamEmail: true,
  teamEmailName: true,
  members: AdminTeamMemberListView,
  pendingInvites: AdminTeamInviteListView,
});

/**
 * One team, or null when there is none with that id.
 */
export const adminTeamRequest = (id: number) =>
  ({
    adminTeam: {
      args: {
        id,
      },
      view: AdminTeamView,
    },
  }) as const;

export const TeamStatView = view<TeamStat>()({
  id: true,
  teamId: true,
  teamName: true,
  period: true,
  documentCount: true,
  emailCount: true,
  apiCount: true,
  emailReports: true,
  totalCount: true,
});

export const TeamStatListView = {
  items: {
    node: TeamStatView,
  },
} as const;

export const TeamStatsPageView = view<TeamStatsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  stats: TeamStatListView,
});

export type TTeamStatsOrderByColumn =
  | "documentCount"
  | "emailCount"
  | "apiCount"
  | "emailReports"
  | "totalCount";

export type TTeamStatsFilters = {
  query?: string;
  page?: number;
  perPage?: number;
  period: string;
  orderByColumn?: TTeamStatsOrderByColumn;
  orderByDirection: "asc" | "desc";
};

/**
 * The team stats table's filters from the URL: the current month unless one is picked.
 */
export const parseTeamStatsSearchParams = (searchParams: URLSearchParams): TTeamStatsFilters => {
  const { query, page, perPage } = ZUrlSearchParamsSchema.parse(Object.fromEntries(searchParams));

  return {
    query,
    page,
    perPage,
    period: searchParams.get("period") ?? currentMonthlyPeriod(),
    orderByColumn: parseOrderByColumn(searchParams.get("orderByColumn")),
    orderByDirection: searchParams.get("orderByDirection") === "asc" ? "asc" : "desc",
  };
};

export const teamStatsRequest = ({
  query,
  page,
  perPage,
  period,
  orderByColumn,
  orderByDirection,
}: TTeamStatsFilters) =>
  ({
    adminTeamStats: {
      args: {
        query,
        page,
        perPage,
        period,
        orderByColumn,
        orderByDirection,
      },
      view: TeamStatsPageView,
    },
  }) as const;

/**
 * A table's paging and search from the URL.
 */
export const parsePagingSearchParams = (searchParams: URLSearchParams) => {
  const { query, page, perPage } = ZUrlSearchParamsSchema.parse(Object.fromEntries(searchParams));

  return {
    query,
    page,
    perPage,
  };
};

export type TAdminMonthlyStat = Pick<
  TeamMonthlyStat,
  "period" | "documentCount" | "emailCount" | "apiCount" | "emailReports"
>;

/**
 * The JSON text fields of a team, as the objects they hold.
 */
export const parseAdminTeamJson = (team: { teamGlobalSettings: string; monthlyStats: string }) => ({
  teamGlobalSettings: parseJson<TeamGlobalSettings>(team.teamGlobalSettings),
  monthlyStats: parseJson<Array<TAdminMonthlyStat>>(team.monthlyStats),
});

const parseJson = <T>(value: string): T =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the server wrote the field with `JSON.stringify` from a typed row of this shape.
  JSON.parse(value) as T;

const parseOrderByColumn = (value: string | null): TTeamStatsOrderByColumn | undefined => {
  if (
    value === "documentCount" ||
    value === "emailCount" ||
    value === "apiCount" ||
    value === "emailReports" ||
    value === "totalCount"
  ) {
    return value;
  }

  return undefined;
};
