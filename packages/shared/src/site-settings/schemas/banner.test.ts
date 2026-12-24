import { describe, expect, it } from "vite-plus/test";

import { ZSiteSettingsBannerSchema } from "./banner.ts";

describe("ZSiteSettingsBannerSchema", () => {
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
