import { z } from "zod";

import { BANNER_TONES } from "../../admin/banner/banner.ts";
import type { BannerTone } from "../../admin/banner/banner.ts";
import { ZSiteSettingsBaseSchema } from "./_base.ts";

export const SITE_SETTINGS_BANNER_ID = "site.banner";

export const DEFAULT_BANNER_TONE: BannerTone = "info";

export const ZSiteSettingsBannerSchema = ZSiteSettingsBaseSchema.extend({
  id: z.literal(SITE_SETTINGS_BANNER_ID),
  data: z
    .object({
      /** Plain text: markup in it shows as typed. */
      content: z.string(),
      // Banners stored before tones had their own colors instead, which are dropped.
      tone: z.enum(BANNER_TONES).default(DEFAULT_BANNER_TONE),
    })
    .optional()
    .default({
      content: "",
      tone: DEFAULT_BANNER_TONE,
    }),
});

export type TSiteSettingsBannerSchema = z.infer<typeof ZSiteSettingsBannerSchema>;
