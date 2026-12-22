import { db } from "@graffiti/db";
import { teams, users } from "@graffiti/db/schema";
import { sendMail } from "@graffiti/email/mailer";
import { TeamLeaveEmailTemplate } from "@graffiti/email/templates/team-leave";
import { eq } from "drizzle-orm";
import { createElement } from "react";

import { getAppUrl } from "../../../constants/app";
import { AppError, AppErrorCode } from "../../../errors/app-error";
import { getEmailContext } from "../../../server-only/email/get-email-context";
import type { JobRunIO } from "../../client/_internal/job";
import { isTeamManager } from "../_team-managers";
import type { TSendTeamMemberLeftEmailJobDefinition } from "./send-team-member-left-email";

export const run = async ({
  payload,
  io,
}: {
  payload: TSendTeamMemberLeftEmailJobDefinition;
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

  const oldMember = await db.query.users.findFirst({
    where: eq(users.id, payload.memberUserId),
    columns: {
      id: true,
      email: true,
      name: true,
    },
  });

  if (!oldMember) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User not found",
    });
  }

  const { branding } = await getEmailContext({
    emailType: "INTERNAL",
    source: {
      type: "team",
      teamId: team.id,
    },
  });

  for (const member of team.members) {
    if (member.userId === oldMember.id) {
      continue;
    }

    await io.runTask(`send-team-member-left-email--${oldMember.id}_${member.id}`, async () => {
      const emailContent = createElement(TeamLeaveEmailTemplate, {
        assetBaseUrl: getAppUrl(),
        baseUrl: getAppUrl(),
        memberName: oldMember.name || "",
        memberEmail: oldMember.email,
        teamName: team.name,
        teamUrl: team.url,
      });

      await sendMail({
        to: member.user.email,
        subject: "A member has left your team",
        react: emailContent,
        branding,
      });
    });
  }
};
