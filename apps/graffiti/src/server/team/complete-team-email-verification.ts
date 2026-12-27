import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { isTokenExpired } from "@graffiti/shared/utils/token-verification.ts";
import { and, eq, lt, or } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateEmails, estateEmailVerifications } from "../../../db/schema/index";

/**
 * Completes a team email verification from the link in its email. The token is the only credential: the person
 * verifying may have no account.
 */
export const completeTeamEmailVerification = async ({ token }: { token: string }) => {
  const teamEmailVerification = await db.query.estateEmailVerifications.findFirst({
    where: eq(estateEmailVerifications.token, token),
    with: {
      team: {
        columns: {
          id: true,
          name: true,
        },
      },
    },
  });

  if (!teamEmailVerification || isTokenExpired(teamEmailVerification.expiresAt)) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Verification token is invalid or has expired.",
    });
  }

  const { team, email, name } = teamEmailVerification;

  if (teamEmailVerification.completed) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Team email verification has already been completed.",
    });
  }

  await db.transaction(async (tx) => {
    const existingTeamEmail = await tx.query.estateEmails.findFirst({
      where: or(eq(estateEmails.email, email), eq(estateEmails.estateId, team.id)),
    });

    if (existingTeamEmail) {
      throw new AppError(AppErrorCode.ALREADY_EXISTS, {
        message: "Email already taken by another team, or this team already has an email.",
      });
    }

    await tx
      .update(estateEmailVerifications)
      .set({
        completed: true,
      })
      .where(
        and(
          eq(estateEmailVerifications.estateId, team.id),
          eq(estateEmailVerifications.email, email),
        ),
      );

    await tx
      .delete(estateEmailVerifications)
      .where(
        and(
          eq(estateEmailVerifications.estateId, team.id),
          lt(estateEmailVerifications.expiresAt, new Date()),
        ),
      );

    await tx.insert(estateEmails).values({
      estateId: team.id,
      email,
      name,
    });
  });
};
