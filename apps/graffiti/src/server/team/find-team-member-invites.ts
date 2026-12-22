import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import type { FindResultResponse } from "@graffiti/shared/types/search-params.ts";
import { and, desc, eq, ilike } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMemberInvites } from "../../../db/schema/index";
import { buildTeamAccessCondition } from "./team-access";

type FindTeamMemberInvitesOptions = {
  userId: number;
  teamId: number;
  query?: string;
  page?: number;
  perPage?: number;
  status?: TeamMemberInviteStatus;
};

/**
 * A page of the team's member invites, without their tokens, for its managers.
 */
export const findTeamMemberInvites = async ({
  userId,
  teamId,
  query,
  page = 1,
  perPage = 10,
  status,
}: FindTeamMemberInvitesOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
      }),
    columns: {
      id: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const whereClause = and(
    eq(teamMemberInvites.teamId, team.id),
    status === undefined ? undefined : eq(teamMemberInvites.status, status),
    query ? ilike(teamMemberInvites.email, `%${query}%`) : undefined,
  );

  const [data, count] = await Promise.all([
    db.query.teamMemberInvites.findMany({
      where: whereClause,
      offset: Math.max(page - 1, 0) * perPage,
      limit: perPage,
      orderBy: [desc(teamMemberInvites.createdAt), desc(teamMemberInvites.id)],
      columns: {
        id: true,
        teamId: true,
        email: true,
        createdAt: true,
        role: true,
        status: true,
      },
    }),
    db.$count(teamMemberInvites, whereClause),
  ]);

  return {
    data,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof data>;
};
