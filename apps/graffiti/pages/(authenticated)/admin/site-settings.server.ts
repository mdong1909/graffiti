import { getSiteSettings } from "@graffiti/lib/server-only/site-settings/get-site-settings";
import { SITE_SETTINGS_BANNER_ID } from "@graffiti/lib/server-only/site-settings/schemas/banner";
import { SITE_SETTINGS_EMAIL_BLOCKLIST_ID } from "@graffiti/lib/server-only/site-settings/schemas/email-blocklist";
import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { requireAdmin } from "../../../src/server/require-admin";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Site Settings" }));

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

  const settings = await getSiteSettings();

  const banner = settings.find((setting) => setting.id === SITE_SETTINGS_BANNER_ID);
  const emailBlocklist = settings.find(
    (setting) => setting.id === SITE_SETTINGS_EMAIL_BLOCKLIST_ID,
  );

  return { banner, emailBlocklist };
});
