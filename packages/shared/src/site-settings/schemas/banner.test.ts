import { describe, expect, it } from "vite-plus/test";

import { ZSiteSettingsBannerSchema } from "./banner.ts";

describe("ZSiteSettingsBannerSchema", () => {
  it("reads a banner stored with its own colors as an information one", () => {
    const banner = ZSiteSettingsBannerSchema.parse({
      id: "site.banner",
      enabled: true,
      data: {
        content: "Closed on Friday",
        bgColor: "#000000",
        textColor: "#FFFFFF",
      },
    });

    expect(banner.data).toEqual({
      content: "Closed on Friday",
      tone: "info",
    });
  });

  it("refuses a tone that isn't one of the three", () => {
    const result = ZSiteSettingsBannerSchema.safeParse({
      id: "site.banner",
      enabled: true,
      data: {
        content: "Closed on Friday",
        tone: "#000000",
      },
    });

    expect(result.success).toBe(false);
  });
});
