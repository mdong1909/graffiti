import type { FindResultResponse } from "@graffiti/shared/types/search-params.ts";
import { and, desc, eq, exists, ilike } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers, teams } from "../../../db/schema/index";
import { isActiveMember } from "../team/active-member";

type FindUserTeamsOptions = {
  userId: number;
  query?: string;
  page?: number;
  perPage?: number;
};

/**
 * A page of the teams a user belongs to, with their role in each, for the admin user page.
 */
export const findUserTeams = async ({
  userId,
  query,
  page = 1,
  perPage = 10,
}: FindUserTeamsOptions) => {
  const buildWhere = (team: Pick<typeof teams, "id" | "name">) =>
    and(
      exists(
        db
          .select({ id: teamMembers.id })
          .from(teamMembers)
          .where(
            and(
              eq(teamMembers.teamId, team.id),
              eq(teamMembers.userId, userId),
              isActiveMember(teamMembers),
            ),
          ),
      ),
      query && query.length > 0 ? ilike(team.name, `%${query}%`) : undefined,
    );

  const [data, count] = await Promise.all([
    db.query.teams.findMany({
      where: (team) => buildWhere(team),
      offset: Math.max(page - 1, 0) * perPage,
      limit: perPage,
      orderBy: desc(teams.createdAt),
      with: {
        members: {
          where: and(eq(teamMembers.userId, userId), isActiveMember(teamMembers)),
          columns: {
            role: true,
          },
        },
      },
    }),
    db.$count(teams, buildWhere(teams)),
  ]);

  const mappedData = data.map((team) => ({
    id: team.id,
    name: team.name,
    url: team.url,
    createdAt: team.createdAt,
    ownerUserId: team.ownerUserId,
    teamRole: team.members[0].role,
  }));

  return {
    data: mappedData,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof mappedData>;
};
