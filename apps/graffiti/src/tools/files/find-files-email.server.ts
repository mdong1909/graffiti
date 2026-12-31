import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateGlobalSettings, estates } from "../../../db/schema/index";

/** Where the estate's members forward emails to add their files, if it has an address. */
export const findFilesEmail = async (estateId: number) => {
  const [settings] = await db
    .select({
      filesEmail: estateGlobalSettings.filesEmail,
    })
    .from(estates)
    .innerJoin(estateGlobalSettings, eq(estateGlobalSettings.id, estates.estateGlobalSettingsId))
    .where(eq(estates.id, estateId));

  return settings?.filesEmail ?? null;
};
