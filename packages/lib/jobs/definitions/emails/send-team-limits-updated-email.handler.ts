import { db } from "@graffiti/db";
import { teams } from "@graffiti/db/schema";
import { sendMail } from "@graffiti/email/mailer";
import {
  TEAM_LIMITS_UPDATED_SUBJECT,
  TeamLimitsUpdatedEmailTemplate,
} from "@graffiti/email/templates/team-limits-updated";
import { eq } from "drizzle-orm";
import { createElement } from "react";

import { getAppUrl } from "../../../constants/app";
import { AppError, AppErrorCode } from "../../../errors/app-error";
import { getEmailContext } from "../../../server-only/email/get-email-context";
import type { JobRunIO } from "../../client/_internal/job";
import type { TSendTeamLimitsUpdatedEmailJobDefinition } from "./send-team-limits-updated-email";

export const run = async ({
  payload,
  io,
}: {
  payload: TSendTeamLimitsUpdatedEmailJobDefinition;
  io: JobRunIO;
}) => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.id, payload.teamId),
    columns: {
      id: true,
      name: true,
    },
    with: {
      owner: {
        columns: {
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

  const { branding } = await getEmailContext({
    emailType: "INTERNAL",
    source: {
      type: "team",
      teamId: team.id,
    },
  });

  await io.runTask("send-team-limits-updated-email", async () => {
    const emailContent = createElement(TeamLimitsUpdatedEmailTemplate, {
      assetBaseUrl: getAppUrl(),
      teamName: team.name,
    });

    await sendMail({
      to: team.owner.email,
      subject: TEAM_LIMITS_UPDATED_SUBJECT,
      react: emailContent,
      branding,
    });
  });
};
