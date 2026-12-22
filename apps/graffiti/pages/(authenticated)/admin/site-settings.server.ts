import { SITE_SETTINGS_BANNER_ID } from "@graffiti/shared/site-settings/schemas/banner.ts";
import { SITE_SETTINGS_EMAIL_BLOCKLIST_ID } from "@graffiti/shared/site-settings/schemas/email-blocklist.ts";
import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { getSiteSettings } from "~/server/site-settings/get-site-settings";

import { requirePermission } from "../../../src/server/require-permission";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Site Settings" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "site.manage");

  const settings = await getSiteSettings();

  const banner = settings.find((setting) => setting.id === SITE_SETTINGS_BANNER_ID);
  const emailBlocklist = settings.find(
    (setting) => setting.id === SITE_SETTINGS_EMAIL_BLOCKLIST_ID,
  );

  return { banner, emailBlocklist };
});
