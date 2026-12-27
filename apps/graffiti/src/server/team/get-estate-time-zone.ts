import { DEFAULT_DOCUMENT_TIME_ZONE } from "@graffiti/shared/constants/time-zones.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { estates } from "../../../db/schema/index";

/** The time zone the estate's settings give its documents, or the default when they leave it to each signer. */
export const getEstateTimeZone = async (estateId: number, reader: Tx | typeof db = db) => {
  const team = await reader.query.estates.findFirst({
    where: eq(estates.id, estateId),
    columns: {
      id: true,
    },
    with: {
      estateGlobalSettings: {
        columns: {
          documentTimezone: true,
        },
      },
    },
  });

  return team?.estateGlobalSettings.documentTimezone ?? DEFAULT_DOCUMENT_TIME_ZONE;
};
