/**
 * What a page loader returns for `AppFatePage`: the snapshot it prefetched on a full page load, or `navigated` on
 * a client navigation, where the page fetches in the browser.
 *
 * The snapshot is sent as JSON text. As an object, Void would write each of its values once and point at them by
 * number, which compresses to several times the size and holds up the first paint on a phone.
 */
export type FatePageLoaderData =
  | {
      status: "found";
      snapshot: string;
    }
  | {
      /** Also on a full page load with more data than fate can send with a page. */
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
