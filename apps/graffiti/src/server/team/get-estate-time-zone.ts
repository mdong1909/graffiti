import { DEFAULT_DOCUMENT_TIME_ZONE } from "@graffiti/shared/constants/time-zones.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { teams } from "../../../db/schema/index";

/** The time zone the estate's settings give its documents, or the default when they leave it to each signer. */
export const getEstateTimeZone = async (teamId: number, reader: Tx | typeof db = db) => {
  const team = await reader.query.teams.findFirst({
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

  return team?.teamGlobalSettings.documentTimezone ?? DEFAULT_DOCUMENT_TIME_ZONE;
};
