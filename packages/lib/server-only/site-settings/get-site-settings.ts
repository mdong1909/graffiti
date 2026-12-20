import { db } from '@graffiti/db';

import { ZSiteSettingsSchema } from './schema';

export const getSiteSettings = async () => {
  const settings = await db.query.siteSettings.findMany();

  return ZSiteSettingsSchema.parse(settings);
};
