import { view } from "react-fate";

import type { Feed, FeedEvent } from "../../server/fate/server";

const PAGE_SIZE = 20;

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

/** An event as the page draws it: its kind already says which tool it came from. */
export type FeedEventRow = Pick<FeedEvent, Exclude<keyof FeedEvent, "__typename" | "tool">>;
