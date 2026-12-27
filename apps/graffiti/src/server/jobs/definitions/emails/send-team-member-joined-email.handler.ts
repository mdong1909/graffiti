import { sendMail } from "@graffiti/email/mailer";
import { TeamJoinEmailTemplate } from "@graffiti/email/templates/team-join";
import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../../../db/client";
import { estateMembers, estates } from "../../../../../db/schema/index";
import { isTeamManager } from "../_team-managers";
import type { TSendTeamMemberJoinedEmailJobDefinition } from "./send-team-member-joined-email";

export const run = async ({
  payload,
  io,
}: {
  payload: TSendTeamMemberJoinedEmailJobDefinition;
  io: JobRunIO;
}) => {
  const team = await db.query.estates.findFirst({
    where: eq(estates.id, payload.estateId),
    with: {
      members: {
        where: (members) => isTeamManager(members),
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

  const invitedMember = await db.query.estateMembers.findFirst({
    where: and(
      eq(estateMembers.userId, payload.memberUserId),
      eq(estateMembers.estateId, payload.estateId),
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
        });

        await sendMail({
          to: member.user.email,
          subject: "A new member has joined your estate",
          react: emailContent,
        });
      },
    );
  }
};
