import { logger } from "@graffiti/shared/utils/logger.ts";
import { prefetchPage } from "void-fate/server";

import type { FatePageLoaderData } from "../../shared/fate-page";

type PageContext = Parameters<typeof prefetchPage>[0];

type PrefetchClient = Parameters<Parameters<typeof prefetchPage<unknown>>[1]>[0];

/**
 * A page loader's fate reads: on a full page load, everything `load` requests, as the snapshot `AppFatePage`
 * renders from; on a client navigation or a link prefetch, nothing, and the page fetches in the browser. Check
 * the session and the team before calling it: the snapshot holds whatever `load` read.
 *
 * fate refuses a snapshot of more than 250,000 values, about 2,700 files or 4,800 issues. The page then fetches in the
 * browser too, which has no such limit.
 */
export const loadFatePage = async <T>(
  c: PageContext,
  load: (fate: PrefetchClient) => Promise<T>,
): Promise<FatePageLoaderData> => {
  let isLoaded = false;

  const result = await prefetchPage(c, async (fate) => {
    const value = await load(fate);

    isLoaded = true;

    return value;
  }).catch((error: unknown) => {
    if (!isLoaded) {
      throw error;
    }

    logger.warn({ err: error }, "A page's data can't be sent with it");

    return null;
  });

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
