import { getSiteSettings } from './get-site-settings';
import { SITE_SETTINGS_EMAIL_BLOCKLIST_ID } from './schemas/email-blocklist';

/**
 * Returns the list of admin-configured email domains that should be treated as
 * disposable / blocked, in addition to the bundled `mailchecker` list.
 *
 * Returns an empty array when the setting has not been configured, is
 * disabled, or cannot be read: a misconfigured setting can never block
 * signups outright.
 */
export const getEmailBlocklistDomains = async (): Promise<Array<string>> => {
  try {
    const settings = await getSiteSettings();

    for (const setting of settings) {
      if (setting.id === SITE_SETTINGS_EMAIL_BLOCKLIST_ID && setting.enabled) {
        return setting.data.domains;
      }
    }
  } catch {
    return [];
  }

  return [];
};
