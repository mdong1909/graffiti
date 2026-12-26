import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { view } from "react-fate";

import type { Feed, FeedEvent } from "../../server/fate/server";
import { filesRequest } from "../files/views";

// Large, because a day's routine events fold into one line: a day of a thousand uploads fills no more of the screen than
// a day of one, so the list keeps asking for pages until it has the whole day. `/fate` limits how often it may ask.
const PAGE_SIZE = 100;

export const FeedEventView = view<FeedEvent>()({
  id: true,
  kind: true,
  actorName: true,
  title: true,
  sentence: true,
  detail: true,
  href: true,
  at: true,
});

export const FeedEventListView = {
  args: {
    first: PAGE_SIZE,
  },
  items: {
    node: FeedEventView,
  },
} as const;

export const FeedView = view<Feed>()({
  id: true,
  events: FeedEventListView,
});

/** The feed, from the latest event. */
export const feedRequest = () =>
  ({
    feed: {
      view: FeedView,
    },
  }) as const;

/** Home's: the feed, and the files that may need something. */
export const homePageRequests = definePageRequests(() => ({
  feed: feedRequest(),
  files: filesRequest(),
}));

/** An event as the page draws it: its kind already says which tool it came from. */
export type FeedEventRow = Pick<FeedEvent, Exclude<keyof FeedEvent, "__typename" | "tool">>;
