import { sendMail } from "@graffiti/email/mailer";
import { TeamEmailRemovedTemplate } from "@graffiti/email/templates/team-email-removed";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq, exists, or } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../db/client";
import { estateEmails } from "../../../db/schema/index";
import { buildTeamAccessCondition } from "./team-access";

export type DeleteTeamEmailOptions = {
  userId: number;
  userEmail: string;
  estateId: number;
};

/**
 * Delete a team email.
 *
 * The user must either be part of the team with the required permissions, or the owner of the email.
 */
export const deleteTeamEmail = async ({ userId, userEmail, estateId }: DeleteTeamEmailOptions) => {
  const team = await db.query.estates.findFirst({
    where: (team) =>
      or(
        buildTeamAccessCondition(team, {
          estateId,
          userId,
          permission: "estate.manage",
        }),
        and(
          eq(team.id, estateId),
          exists(
            db
              .select({ estateId: estateEmails.estateId })
              .from(estateEmails)
              .where(and(eq(estateEmails.estateId, team.id), eq(estateEmails.email, userEmail))),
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

  await db.delete(estateEmails).where(eq(estateEmails.estateId, estateId));

  try {
    const assetBaseUrl = getAppUrl();

    const template = createElement(TeamEmailRemovedTemplate, {
      assetBaseUrl,
      teamEmail: team.teamEmail?.email ?? "",
      teamName: team.name,
    });

    await sendMail({
      to: {
        address: team.owner.email,
        name: team.owner.name ?? "",
      },
      subject: `Estate email has been revoked for ${team.name}`,
      react: template,
    });
  } catch {
    // Todo: Teams - Alert us.
    // We don't want to prevent a user from revoking access because an email could not be sent.
  }
};
