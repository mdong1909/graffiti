import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { fateType } from "../define";

// VOID-WORKAROUND(pages-build-id): a public way to read the build. Void writes this constant into a build, and the same
// value into each page's `void-pages-build` meta tag. `vp dev` has neither.
declare const __VOID_PAGES_BUILD_ID__: string | undefined;

/** There is one record, the same for everyone. */
const APP_VERSION_ID = "app";

export type AppVersionRecord = {
  id: string;
  /** The build this Worker runs, which changes when a deploy changes the app. */
  build: string | null;
};

export const appVersionDataView = dataView<AppVersionRecord>("AppVersion")({
  id: true,
  build: true,
});

export type AppVersion = Entity<typeof appVersionDataView, "AppVersion">;

export const appVersionType = fateType<AppVersionRecord>({
  view: appVersionDataView,
  byIds: async ({ ids }) =>
    ids
      .filter((id) => id === APP_VERSION_ID)
      .map((id) => ({
        id,
        build: typeof __VOID_PAGES_BUILD_ID__ === "string" ? __VOID_PAGES_BUILD_ID__ : null,
      })),
  root: {
    name: "appVersion",
    id: () => APP_VERSION_ID,
  },
});

export default [appVersionType];
