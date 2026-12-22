import { sendMail } from "@graffiti/email/mailer";
import { TeamJoinEmailTemplate } from "@graffiti/email/templates/team-join";
import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../../../db/client";
import { teamMembers, teams } from "../../../../../db/schema/index";
import { isTeamManager } from "../_team-managers";
import type { TSendTeamMemberJoinedEmailJobDefinition } from "./send-team-member-joined-email";

export const run = async ({
  payload,
  io,
}: {
  payload: TSendTeamMemberJoinedEmailJobDefinition;
  io: JobRunIO;
}) => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.id, payload.teamId),
    with: {
      members: {
        where: (members) => isTeamManager(members.role),
        with: {
          user: {
            columns: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
      },
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  const invitedMember = await db.query.teamMembers.findFirst({
    where: and(
      eq(teamMembers.userId, payload.memberUserId),
      eq(teamMembers.teamId, payload.teamId),
    ),
    with: {
      user: {
        columns: {
          id: true,
          email: true,
          name: true,
        },
      },
    },
  });

  if (!invitedMember) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team member not found",
    });
  }

  for (const member of team.members) {
    if (member.id === invitedMember.id) {
      continue;
    }

    await io.runTask(
      `send-team-member-joined-email--${invitedMember.id}_${member.id}`,
      async () => {
        const emailContent = createElement(TeamJoinEmailTemplate, {
          assetBaseUrl: getAppUrl(),
          baseUrl: getAppUrl(),
          memberName: invitedMember.user.name || "",
          memberEmail: invitedMember.user.email,
          teamName: team.name,
          teamUrl: team.url,
        });

        await sendMail({
          to: member.user.email,
          subject: "A new member has joined your team",
          react: emailContent,
        });
      },
    );
  }
};
