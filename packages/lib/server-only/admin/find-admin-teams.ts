import type { SQL } from "drizzle-orm";
import { and, asc, desc, eq, exists, ilike, or, sql } from "drizzle-orm";

import { db } from "@graffiti/db";
import { teamClaims, teamMembers, teams, users } from "@graffiti/db/schema";

import type { FindResultResponse } from "../../types/search-params";

type FindAdminTeamsOptions = {
  query?: string;
  page?: number;
  perPage?: number;
  ownerUserId?: number;
  memberUserId?: number;
};

/**
 * A page of all teams for the admin pages. A query matches the name, url or owner email; `claim:<id>` matches the
 * claim a team was copied from, and a number matches the team id.
 */
export const findAdminTeams = async ({
  query,
  page = 1,
  perPage = 10,
  ownerUserId,
  memberUserId,
}: FindAdminTeamsOptions) => {
  const buildWhere = (
    team: Pick<typeof teams, "id" | "name" | "url" | "ownerUserId" | "teamClaimId">,
  ) => {
    let queryFilter: SQL | undefined;

    if (query) {
      queryFilter = or(
        ilike(team.name, `%${query}%`),
        ilike(team.url, `%${query}%`),
        exists(
          db
            .select({ id: users.id })
            .from(users)
            .where(and(eq(users.id, team.ownerUserId), ilike(users.email, `%${query}%`))),
        ),
      );
    }

    if (query?.startsWith("claim:")) {
      queryFilter = exists(
        db
          .select({ id: teamClaims.id })
          .from(teamClaims)
          .where(
            and(
              eq(teamClaims.id, team.teamClaimId),
              ilike(teamClaims.originalSubscriptionClaimId, `%${query.slice(6)}%`),
            ),
          ),
      );
    }

    if (query && /^\d+$/.test(query)) {
      queryFilter = or(eq(team.id, Number(query)), sql`lower(${team.url}) = lower(${query})`);
    }

    return and(
      queryFilter,
      ownerUserId ? eq(team.ownerUserId, ownerUserId) : undefined,
      memberUserId
        ? exists(
            db
              .select({ id: teamMembers.id })
              .from(teamMembers)
              .where(and(eq(teamMembers.teamId, team.id), eq(teamMembers.userId, memberUserId))),
          )
        : undefined,
    );
  };

  const [data, count] = await Promise.all([
    db.query.teams.findMany({
      where: (team) => buildWhere(team),
      offset: Math.max(page - 1, 0) * perPage,
      limit: perPage,
      orderBy: query ? asc(teams.name) : desc(teams.createdAt),
      columns: {
        id: true,
        type: true,
        createdAt: true,
        updatedAt: true,
        name: true,
        url: true,
      },
      with: {
        owner: {
          columns: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    }),
    db.$count(teams, buildWhere(teams)),
  ]);

  return {
    data,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof data>;
};
