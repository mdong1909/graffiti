import { sendMail } from "@graffiti/email/mailer";
import { TeamEmailRemovedTemplate } from "@graffiti/email/templates/team-email-removed";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq, exists, or } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../db/client";
import { teamEmails } from "../../../db/schema/index";
import { buildTeamAccessCondition } from "./team-access";

export type DeleteTeamEmailOptions = {
  userId: number;
  userEmail: string;
  teamId: number;
};

/**
 * Delete a team email.
 *
 * The user must either be part of the team with the required permissions, or the owner of the email.
 */
export const deleteTeamEmail = async ({ userId, userEmail, teamId }: DeleteTeamEmailOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      or(
        buildTeamAccessCondition(team, {
          teamId,
          userId,
          roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
        }),
        and(
          eq(team.id, teamId),
          exists(
            db
              .select({ teamId: teamEmails.teamId })
              .from(teamEmails)
              .where(and(eq(teamEmails.teamId, team.id), eq(teamEmails.email, userEmail))),
          ),
        ),
      ),
    with: {
      teamEmail: true,
      owner: {
        columns: {
          name: true,
          email: true,
        },
      },
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  await db.delete(teamEmails).where(eq(teamEmails.teamId, teamId));

  try {
    const assetBaseUrl = getAppUrl();

    const template = createElement(TeamEmailRemovedTemplate, {
      assetBaseUrl,
      baseUrl: getAppUrl(),
      teamEmail: team.teamEmail?.email ?? "",
      teamName: team.name,
      teamUrl: team.url,
    });

    await sendMail({
      to: {
        address: team.owner.email,
        name: team.owner.name ?? "",
      },
      subject: `Team email has been revoked for ${team.name}`,
      react: template,
    });
  } catch {
    // Todo: Teams - Alert us.
    // We don't want to prevent a user from revoking access because an email could not be sent.
  }
};
