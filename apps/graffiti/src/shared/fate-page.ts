import type { VoidFateSnapshot } from "void-fate/server";

/**
 * What a page loader returns for `AppFatePage`: the snapshot it prefetched on a full page load, or `navigated` on
 * a client navigation, where the page fetches in the browser.
 */
export type FatePageLoaderData =
  | {
      status: "found";
      snapshot: VoidFateSnapshot;
    }
  | {
      status: "navigated";
      snapshot: null;
    };
