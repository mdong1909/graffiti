import type { SiteSettingsCache } from '@graffiti/lib/server-only/site-settings/cache';
import { kv } from 'void/kv';

const SITE_SETTINGS_KEY = 'site-settings:all';

// The banner is shown on every authenticated page and changes a few times a year, so a minute of
// staleness is harmless. Admin writes delete the key, so they show up at once.
const SITE_SETTINGS_TTL_SECONDS = 60;

export const kvSiteSettingsCache: SiteSettingsCache = {
  get: async () => await kv.get(SITE_SETTINGS_KEY),
  set: async (value) => {
    await kv.put(SITE_SETTINGS_KEY, value, { ttl: SITE_SETTINGS_TTL_SECONDS });
  },
  delete: async () => {
    await kv.delete(SITE_SETTINGS_KEY);
  },
};
