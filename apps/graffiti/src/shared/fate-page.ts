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

/**
 * What a page's `clientProps` returns, so a client navigation opens it at once on what fate has cached, without waiting
 * for its loader. Only for a page whose loader returns nothing but `loadFatePage(...)`.
 */
export const NAVIGATED_PAGE = {
  status: "navigated",
  snapshot: null,
} satisfies FatePageLoaderData;
