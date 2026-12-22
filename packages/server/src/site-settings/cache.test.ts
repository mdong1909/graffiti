import type { TSiteSettingsSchema } from "@graffiti/shared/site-settings/schema.ts";
import { describe, expect, it, vi } from "vite-plus/test";

import type { SiteSettingsCache } from "./cache.ts";
import { invalidateSiteSettings, readThroughSiteSettings } from "./cache.ts";

const createFakeCache = (initial?: TSiteSettingsSchema) => {
  let stored: TSiteSettingsSchema | null = initial ?? null;

  const cache: SiteSettingsCache = {
    get: async () => stored,
    set: async (value) => {
      stored = value;
    },
    delete: async () => {
      stored = null;
    },
  };

  return cache;
};

const bannerSettings = (content: string): TSiteSettingsSchema => [
  {
    id: "site.banner",
    enabled: true,
    data: {
      content,
      bgColor: "#000000",
      textColor: "#FFFFFF",
    },
  },
];

describe("readThroughSiteSettings", () => {
  it("loads once and serves the cached value afterwards", async () => {
    const cache = createFakeCache();
    const load = vi.fn(async () => bannerSettings("first"));

    await readThroughSiteSettings(load, cache);
    const second = await readThroughSiteSettings(load, cache);

    expect(load).toHaveBeenCalledTimes(1);
    expect(second).toEqual(bannerSettings("first"));
  });

  it("loads again after an admin write invalidates the cache", async () => {
    const cache = createFakeCache();
    let content = "before";
    const load = async () => bannerSettings(content);

    await readThroughSiteSettings(load, cache);

    content = "after";
    await invalidateSiteSettings(cache);

    expect(await readThroughSiteSettings(load, cache)).toEqual(bannerSettings("after"));
  });

  it("ignores a cached value that no longer matches the schema", async () => {
    const cache = createFakeCache(JSON.parse('[{"id":"site.banner","enabled":"yes"}]'));

    const result = await readThroughSiteSettings(async () => bannerSettings("fresh"), cache);

    expect(result).toEqual(bannerSettings("fresh"));
  });

  it("falls back to the database when the cache throws", async () => {
    const cache: SiteSettingsCache = {
      get: async () => {
        throw new Error("kv down");
      },
      set: async () => {
        throw new Error("kv down");
      },
      delete: async () => {
        throw new Error("kv down");
      },
    };

    expect(await readThroughSiteSettings(async () => bannerSettings("db"), cache)).toEqual(
      bannerSettings("db"),
    );
    await expect(invalidateSiteSettings(cache)).resolves.toBeUndefined();
  });
});
