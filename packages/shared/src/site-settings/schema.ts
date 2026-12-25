import { z } from "zod";

import { ZSiteSettingsBannerSchema } from "./schemas/banner.ts";
import { ZSiteSettingsEmailBlocklistSchema } from "./schemas/email-blocklist.ts";

const ZSiteSettingSchema = z.union([ZSiteSettingsBannerSchema, ZSiteSettingsEmailBlocklistSchema]);

export const ZSiteSettingsSchema = z.array(ZSiteSettingSchema);

export type TSiteSettingsSchema = z.infer<typeof ZSiteSettingsSchema>;
