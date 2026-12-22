import { invalidateSiteSettings } from "@graffiti/server/site-settings/cache.ts";
import type { TSiteSettingSchema } from "@graffiti/shared/site-settings/schema.ts";

import { db } from "../../../db/client";
import { siteSettings } from "../../../db/schema/index";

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
