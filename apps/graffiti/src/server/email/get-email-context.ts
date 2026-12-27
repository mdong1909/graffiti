import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { EstateGlobalSettings } from "@graffiti/shared/records/rows.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { estates } from "../../../db/schema/index";

export type EmailContextResponse = {
  settings: Omit<EstateGlobalSettings, "id">;
  /**
   * Whether the team is prevented from sending emails.
   *
   * When true, ALL emails sent on behalf of this team must be skipped.
   */
  emailsDisabled: boolean;
  estateId: number;
  teamName: string;
};

export const getEmailContext = async ({
  estateId,
}: {
  estateId: number;
}): Promise<EmailContextResponse> => {
  const team = await db.query.estates.findFirst({
    where: eq(estates.id, estateId),
    with: {
      owner: {
        columns: {
          banned: true,
        },
      },
      estateGlobalSettings: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  return {
    settings: team.estateGlobalSettings,
    emailsDisabled: Boolean(team.owner.banned),
    estateId: team.id,
    teamName: team.name,
  };
};
