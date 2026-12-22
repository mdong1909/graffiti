import type { Team } from "@graffiti/shared/records/rows.ts";
import type { FindResultResponse } from "@graffiti/shared/types/search-params.ts";
import type { AnyColumn } from "drizzle-orm";
import { and, asc, desc, eq, getTableColumns, ilike } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers, teams } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";
import { buildTeamAccessCondition } from "./team-access";

export type FindTeamsOptions = {
  userId: number;
  query?: string;
  page?: number;
  perPage?: number;
  orderBy?: {
    column: keyof Team;
    direction: "asc" | "desc";
  };
};

/**
 * A page of the teams the user belongs to, each with their role in it.
 */
export const findTeams = async ({
  userId,
  query,
  page = 1,
  perPage = 10,
  orderBy,
}: FindTeamsOptions) => {
  const orderByColumn = orderBy?.column ?? "name";
  const orderByDirection = orderBy?.direction ?? "desc";

  const whereClause = (team: { id: AnyColumn; name: AnyColumn }) =>
    and(
      buildTeamAccessCondition(team, { teamId: undefined, userId }),
      query && query.length > 0 ? ilike(team.name, `%${query}%`) : undefined,
    );

  const orderByColumnSql = getTableColumns(teams)[orderByColumn];

  const [data, count] = await Promise.all([
    db.query.teams.findMany({
      where: whereClause,
      offset: Math.max(page - 1, 0) * perPage,
      limit: perPage,
      orderBy: orderByDirection === "asc" ? asc(orderByColumnSql) : desc(orderByColumnSql),
      with: {
        members: {
          where: and(eq(teamMembers.userId, userId), isActiveMember(teamMembers)),
          columns: {
            role: true,
          },
        },
      },
    }),
    db.$count(teams, whereClause(teams)),
  ]);

  const maskedData = data.map(({ members, ...team }) => ({
    ...team,
    currentTeamRole: members[0].role,
  }));

  return {
    data: maskedData,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof maskedData>;
};
