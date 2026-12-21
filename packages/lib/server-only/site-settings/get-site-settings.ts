import { db } from '@graffiti/db';

import { readThroughSiteSettings } from './cache';
import { ZSiteSettingsSchema } from './schema';

export const getSiteSettings = async () => {
  return await readThroughSiteSettings(async () => {
    const settings = await db.query.siteSettings.findMany();

    return ZSiteSettingsSchema.parse(settings);
  });
};
