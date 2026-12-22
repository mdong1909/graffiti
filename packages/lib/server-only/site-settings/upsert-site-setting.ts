import { db } from "@graffiti/db";
import { siteSettings } from "@graffiti/db/schema";

import { invalidateSiteSettings } from "./cache";
import type { TSiteSettingSchema } from "./schema";

export type UpsertSiteSettingOptions = TSiteSettingSchema & {
  userId?: number | null;
};

export const upsertSiteSetting = async ({
  id,
  enabled,
  data,
  userId,
}: UpsertSiteSettingOptions) => {
  const values = {
    enabled,
    data,
    lastModifiedByUserId: userId,
    lastModifiedAt: new Date(),
  };

  const [setting] = await db
    .insert(siteSettings)
    .values({
      id,
      ...values,
    })
    .onConflictDoUpdate({
      target: siteSettings.id,
      set: values,
    })
    .returning();

  await invalidateSiteSettings();

  return setting;
};
