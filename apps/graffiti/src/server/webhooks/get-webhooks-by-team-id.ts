import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, desc, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { webhooks } from "../../../db/schema/index";
import { findTeamWithAccess } from "./team-access";
import { isTeamWebhookCondition } from "./webhook";

export const getWebhooksByTeamId = async (teamId: number, userId: number) => {
  const team = await findTeamWithAccess({
    teamId,
    userId,
    roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  return await db.query.webhooks.findMany({
    columns: {
      secret: false,
    },
    where: and(eq(webhooks.teamId, teamId), isTeamWebhookCondition()),
    orderBy: desc(webhooks.createdAt),
  });
};
