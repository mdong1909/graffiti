import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TeamGlobalSettings } from "@graffiti/shared/records/rows.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teams } from "../../../db/schema/index";

export type EmailContextResponse = {
  settings: Omit<TeamGlobalSettings, "id">;
  /**
   * Whether the team is prevented from sending emails.
   *
   * When true, ALL emails sent on behalf of this team must be skipped.
   */
  emailsDisabled: boolean;
  teamId: number;
  teamName: string;
};

export const getEmailContext = async ({
  teamId,
}: {
  teamId: number;
}): Promise<EmailContextResponse> => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.id, teamId),
    with: {
      owner: {
        columns: {
          banned: true,
        },
      },
      teamGlobalSettings: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  return {
    settings: team.teamGlobalSettings,
    emailsDisabled: Boolean(team.owner.banned),
    teamId: team.id,
    teamName: team.name,
  };
};
