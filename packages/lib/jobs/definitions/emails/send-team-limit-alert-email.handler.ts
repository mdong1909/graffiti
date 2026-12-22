import { db } from "@graffiti/db";
import { teams } from "@graffiti/db/schema";
import { sendMail } from "@graffiti/email/mailer";
import { TeamLimitAlertEmailTemplate } from "@graffiti/email/templates/team-limit-alert";
import { eq } from "drizzle-orm";
import { createElement } from "react";

import { getAppUrl } from "../../../constants/app";
import { AppError, AppErrorCode } from "../../../errors/app-error";
import { getEmailContext } from "../../../server-only/email/get-email-context";
import { INTERNAL_CLAIM_ID } from "../../../types/subscription";
import type { JobRunIO } from "../../client/_internal/job";
import { isTeamManager } from "../_team-managers";
import type { TSendTeamLimitAlertEmailJobDefinition } from "./send-team-limit-alert-email";

export const run = async ({
  payload,
  io,
}: {
  payload: TSendTeamLimitAlertEmailJobDefinition;
  io: JobRunIO;
}) => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.id, payload.teamId),
    with: {
      teamClaim: true,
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

  // Do not send emails for "free" claims.
  if (team.teamClaim.originalSubscriptionClaimId === INTERNAL_CLAIM_ID.FREE) {
    io.logger.info({
      msg: 'Skipping team limit alert email for "free" claim',
      teamId: team.id,
    });

    return;
  }

  const { branding } = await getEmailContext({
    emailType: "INTERNAL",
    source: {
      type: "team",
      teamId: team.id,
    },
  });

  const memberSubject =
    payload.kind === "quotaNearing" ? "Approaching Your Plan Limits" : "Team Review Required";

  for (const member of team.members) {
    await io.runTask(`send-team-limit-alert-email-${member.id}`, async () => {
      const emailContent = createElement(TeamLimitAlertEmailTemplate, {
        assetBaseUrl: getAppUrl(),
        teamName: team.name,
        counter: payload.counter,
        kind: payload.kind,
        period: payload.period,
      });

      await sendMail({
        to: member.user.email,
        subject: memberSubject,
        react: emailContent,
        branding,
      });
    });
  }
};
