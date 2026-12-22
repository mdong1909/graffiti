import { db } from "@graffiti/db";
import { TeamType } from "@graffiti/db/enums";
import { teamMembers, users } from "@graffiti/db/schema";
import type { Team } from "@graffiti/db/types";
import { sendMail } from "@graffiti/email/mailer";
import { TeamDeleteEmailTemplate } from "@graffiti/email/templates/team-delete";
import { and, eq, ne } from "drizzle-orm";
import { createElement } from "react";

import { getAppUrl } from "../../constants/app";
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "../../constants/teams";
import { AppError, AppErrorCode } from "../../errors/app-error";
import { jobs } from "../../jobs/client";
import { deleteTeamData } from "./delete-team-data";
import { buildTeamAccessCondition } from "./team-access";

export type DeleteTeamOptions = {
  userId: number;
  teamId: number;
};

/**
 * Throws unless the user may delete the team: they must be one of its admins, and a personal team stays while it
 * is the only team the user belongs to, so nobody is left without one. Callers that move or orphan the team's
 * documents first must call this before they do, so a refused deletion leaves the documents where they were.
 */
export const assertTeamCanBeDeleted = async ({ userId, teamId }: DeleteTeamOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["DELETE_TEAM"],
      }),
  });

  if (!team) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "You are not authorized to delete this team",
    });
  }

  if (team.type === TeamType.PERSONAL) {
    const otherTeamCount = await db.$count(
      teamMembers,
      and(eq(teamMembers.userId, userId), ne(teamMembers.teamId, team.id)),
    );

    if (otherTeamCount === 0) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "You cannot delete your only team",
      });
    }
  }

  return team;
};

/**
 * Deletes a team for one of its admins and tells its other members.
 */
export const deleteTeam = async ({ userId, teamId }: DeleteTeamOptions) => {
  const team = await assertTeamCanBeDeleted({
    userId,
    teamId,
  });

  const membersToNotify = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
    })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .where(and(eq(teamMembers.teamId, team.id), ne(teamMembers.userId, userId)));

  await deleteTeamData({ team });

  await jobs.triggerJob({
    name: "send.team-deleted.email",
    payload: {
      team: {
        name: team.name,
        url: team.url,
      },
      members: membersToNotify.map((member) => ({
        id: member.id,
        name: member.name || "",
        email: member.email,
      })),
    },
  });
};

type SendTeamDeleteEmailOptions = {
  email: string;
  team: Pick<Team, "url" | "name">;
  deletedByAdmin?: boolean;
};

/**
 * Sent after the team is gone, so it carries the default branding rather than the team's.
 */
export const sendTeamDeleteEmail = async ({
  email,
  team,
  deletedByAdmin = false,
}: SendTeamDeleteEmailOptions) => {
  const template = createElement(TeamDeleteEmailTemplate, {
    assetBaseUrl: getAppUrl(),
    baseUrl: getAppUrl(),
    teamUrl: team.url,
    deletedByAdmin,
  });

  await sendMail({
    to: email,
    subject: `Team "${team.name}" has been deleted on Graffiti`,
    react: template,
  });
};
