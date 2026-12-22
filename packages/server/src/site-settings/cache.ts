import type { TSiteSettingsSchema } from "@graffiti/shared/site-settings/schema.ts";
import { ZSiteSettingsSchema } from "@graffiti/shared/site-settings/schema.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";

export type SiteSettingsCache = {
  get: () => Promise<TSiteSettingsSchema | null>;
  set: (value: TSiteSettingsSchema) => Promise<void>;
  delete: () => Promise<void>;
};

let siteSettingsCache: SiteSettingsCache | null = null;

export const setSiteSettingsCache = (cache: SiteSettingsCache | null) => {
  siteSettingsCache = cache;
};

// A stored value is re-validated, since a deploy can change the schema while old entries live on.
// The cache is an optimisation, so a KV outage must not take the banner or the signup blocklist down with it.
export const readThroughSiteSettings = async (
  load: () => Promise<TSiteSettingsSchema>,
  cache: SiteSettingsCache | null = siteSettingsCache,
): Promise<TSiteSettingsSchema> => {
  if (!cache) {
    return await load();
  }

  try {
    const cached = ZSiteSettingsSchema.safeParse(await cache.get());

    if (cached.success) {
      return cached.data;
    }
  } catch (error) {
    logger.warn({ msg: "Site settings cache read failed", error });
  }

  const settings = await load();

  try {
    await cache.set(settings);
  } catch (error) {
    logger.warn({ msg: "Site settings cache write failed", error });
  }

  return settings;
};

// Called after every admin write. Without it the old value would be served until the TTL runs out.
export const invalidateSiteSettings = async (
  cache: SiteSettingsCache | null = siteSettingsCache,
) => {
  if (!cache) {
    return;
  }

  try {
    await cache.delete();
  } catch (error) {
    logger.error({
      msg: "Site settings cache invalidation failed, stale until the TTL expires",
      error,
    });
  }
};
