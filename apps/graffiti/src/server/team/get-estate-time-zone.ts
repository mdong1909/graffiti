import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teams } from "../../../db/schema/index";

/** The time zone the estate's settings give its documents, or UTC when they leave it to each signer. */
export const getEstateTimeZone = async (teamId: number) => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.id, teamId),
    columns: {
      id: true,
    },
    with: {
      teamGlobalSettings: {
        columns: {
          documentTimezone: true,
        },
      },
    },
  });

  return team?.teamGlobalSettings.documentTimezone ?? "UTC";
};
