import { sendMail } from "@graffiti/email/mailer";
import { ConfirmTeamEmailTemplate } from "@graffiti/email/templates/confirm-team-email";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { Team } from "@graffiti/shared/records/rows.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { createTokenVerification } from "@graffiti/shared/utils/token-verification.ts";
import { eq } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../db/client";
import { isUniqueViolation } from "../../../db/errors";
import { teamEmails, teamEmailVerifications } from "../../../db/schema/index";
import { buildTeamAccessCondition } from "./team-access";

export type CreateTeamEmailVerificationOptions = {
  userId: number;
  teamId: number;
  data: {
    email: string;
    name: string;
  };
};

export const createTeamEmailVerification = async ({
  userId,
  teamId,
  data,
}: CreateTeamEmailVerificationOptions): Promise<void> => {
  try {
    const team = await db.query.teams.findFirst({
      where: (team) =>
        buildTeamAccessCondition(team, {
          teamId,
          userId,
          roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
        }),
      with: {
        teamEmail: true,
        emailVerification: true,
      },
    });

    if (!team) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Team not found",
      });
    }

    if (team.teamEmail || team.emailVerification) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "Team already has an email or existing email verification.",
      });
    }

    const { token, expiresAt } = createTokenVerification({ hours: 1 });

    await db.transaction(async (tx) => {
      const existingTeamEmail = await tx.query.teamEmails.findFirst({
        where: eq(teamEmails.email, data.email),
      });

      if (existingTeamEmail) {
        throw new AppError(AppErrorCode.ALREADY_EXISTS, {
          message: "Email already taken by another team.",
        });
      }

      await tx.insert(teamEmailVerifications).values({
        token,
        expiresAt,
        email: data.email,
        name: data.name,
        teamId,
      });
    });

    // Send email outside the transaction to avoid holding a connection
    // open during network I/O.
    await sendTeamEmailVerificationEmail(data.email, token, team);
  } catch (error) {
    logger.error(error);

    if (isUniqueViolation(error)) {
      throw new AppError(AppErrorCode.ALREADY_EXISTS, {
        message: "Email already taken by another team.",
      });
    }

    throw error;
  }
};

/**
 * Send an email to a user asking them to accept a team email request.
 *
 * @param email The email address to use for the team.
 * @param token The token used to authenticate that the user has granted access.
 * @param teamName The name of the team the user is being invited to.
 * @param teamUrl The url of the team the user is being invited to.
 */
export const sendTeamEmailVerificationEmail = async (email: string, token: string, team: Team) => {
  const assetBaseUrl = getAppUrl();

  const template = createElement(ConfirmTeamEmailTemplate, {
    assetBaseUrl,
    baseUrl: getAppUrl(),
    teamName: team.name,
    teamUrl: team.url,
    token,
  });

  await sendMail({
    to: email,
    subject: `A request to use your email has been initiated by ${team.name} on Graffiti`,
    react: template,
  });
};
