import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { createTokenVerification } from "@graffiti/shared/utils/token-verification.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateEmailVerifications } from "../../../db/schema/index";
import { sendTeamEmailVerificationEmail } from "./create-team-email-verification";
import { buildTeamAccessCondition } from "./team-access";

export type ResendTeamMemberInvitationOptions = {
  userId: number;
  estateId: number;
};

/**
 * Resend a team email verification with a new token.
 */
export const resendTeamEmailVerification = async ({
  userId,
  estateId,
}: ResendTeamMemberInvitationOptions): Promise<void> => {
  const team = await db.query.estates.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        estateId,
        userId,
        permission: "estate.manage",
      }),
    with: {
      emailVerification: true,
    },
  });

  if (!team) {
    throw new AppError("TeamNotFound", {
      message: "User is not a member of the team.",
    });
  }

  const { emailVerification } = team;

  if (!emailVerification) {
    throw new AppError("VerificationNotFound", {
      message: "No team email verification exists for this team.",
    });
  }

  const { token, expiresAt } = createTokenVerification({ hours: 1 });

  await db
    .update(estateEmailVerifications)
    .set({
      token,
      expiresAt,
    })
    .where(eq(estateEmailVerifications.estateId, estateId));

  // Send email outside any transaction to avoid holding a connection
  // open during network I/O.
  await sendTeamEmailVerificationEmail(emailVerification.email, token, team);
};
