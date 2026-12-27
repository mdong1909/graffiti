import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { EstateMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import type { FindResultResponse } from "@graffiti/shared/types/search-params.ts";
import { and, desc, eq, ilike } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateMemberInvites } from "../../../db/schema/index";
import { buildTeamAccessCondition } from "./team-access";

type FindTeamMemberInvitesOptions = {
  userId: number;
  estateId: number;
  query?: string;
  page?: number;
  perPage?: number;
  status?: EstateMemberInviteStatus;
};

/**
 * A page of the team's member invites, without their tokens, for its admins.
 */
export const findTeamMemberInvites = async ({
  userId,
  estateId,
  query,
  page = 1,
  perPage = 10,
  status,
}: FindTeamMemberInvitesOptions) => {
  const team = await db.query.estates.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        estateId,
        userId,
        permission: "people.manage",
      }),
    columns: {
      id: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const whereClause = and(
    eq(estateMemberInvites.estateId, team.id),
    status === undefined ? undefined : eq(estateMemberInvites.status, status),
    query ? ilike(estateMemberInvites.email, `%${query}%`) : undefined,
  );

  const [data, count] = await Promise.all([
    db.query.estateMemberInvites.findMany({
      where: whereClause,
      offset: Math.max(page - 1, 0) * perPage,
      limit: perPage,
      orderBy: [desc(estateMemberInvites.createdAt), desc(estateMemberInvites.id)],
      columns: {
        id: true,
        estateId: true,
        email: true,
        createdAt: true,
        resentAt: true,
        role: true,
        isAdmin: true,
        status: true,
      },
    }),
    db.$count(estateMemberInvites, whereClause),
  ]);

  return {
    data,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof data>;
};
