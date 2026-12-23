import { SITE_SETTINGS_BANNER_ID } from "@graffiti/shared/site-settings/schemas/banner.ts";
import { SITE_SETTINGS_EMAIL_BLOCKLIST_ID } from "@graffiti/shared/site-settings/schemas/email-blocklist.ts";
import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { requirePermission } from "../../../src/server/require-permission";
import { getSiteSettingChanges } from "../../../src/server/site-settings/get-site-setting-changes";
import { getSiteSettings } from "../../../src/server/site-settings/get-site-settings";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Site settings" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "site.manage");

  const [settings, changes] = await Promise.all([getSiteSettings(), getSiteSettingChanges()]);

  return {
    banner: settings.find((setting) => setting.id === SITE_SETTINGS_BANNER_ID),
    emailBlocklist: settings.find((setting) => setting.id === SITE_SETTINGS_EMAIL_BLOCKLIST_ID),
    changes,
  };
});
