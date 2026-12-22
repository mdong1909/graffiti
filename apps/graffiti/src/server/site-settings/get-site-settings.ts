import { readThroughSiteSettings } from "@graffiti/server/site-settings/cache.ts";
import { ZSiteSettingsSchema } from "@graffiti/shared/site-settings/schema.ts";

import { db } from "../../../db/client";

export const getSiteSettings = async () => {
  return await readThroughSiteSettings(async () => {
    const settings = await db.query.siteSettings.findMany();

    return ZSiteSettingsSchema.parse(settings);
  });
};
