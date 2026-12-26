import { prefetchPage } from "void-fate/server";

import type { FatePageLoaderData } from "../../shared/fate-page";

type PageContext = Parameters<typeof prefetchPage>[0];

type PrefetchClient = Parameters<Parameters<typeof prefetchPage<unknown>>[1]>[0];

/**
 * A page loader's fate reads: on a full page load, everything `load` requests, as the snapshot `AppFatePage`
 * renders from; on a client navigation or a link prefetch, nothing, and the page fetches in the browser. Check
 * the session and the team before calling it: the snapshot holds whatever `load` read.
 */
export const loadFatePage = async <T>(
  c: PageContext,
  load: (fate: PrefetchClient) => Promise<T>,
): Promise<FatePageLoaderData> => {
  const result = await prefetchPage(c, load);

  if (!result) {
    return {
      status: "navigated",
      snapshot: null,
    };
  }

  return {
    status: "found",
    snapshot: JSON.stringify(result.snapshot),
  };
};
