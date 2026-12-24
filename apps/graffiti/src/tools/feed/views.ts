import { view } from "react-fate";

import type { FeedEvent, FeedPage } from "../../server/fate/server";
import { DEFAULT_PER_PAGE } from "./page-id";

export const FeedEventView = view<FeedEvent>()({
  id: true,
  tool: true,
  actorName: true,
  avatarImageId: true,
  title: true,
  sentence: true,
  detail: true,
  href: true,
  at: true,
});

export const FeedEventListView = {
  items: {
    node: FeedEventView,
  },
} as const;

export const FeedPageView = view<FeedPage>()({
  id: true,
  events: FeedEventListView,
  total: true,
});

type FeedFilters = {
  page: number | null;
  perPage: number | null;
};

/** A page of the feed. */
export const feedRequest = ({ page, perPage }: FeedFilters) =>
  ({
    feed: {
      args: {
        page: page ?? 1,
        perPage: perPage ?? DEFAULT_PER_PAGE,
      },
      view: FeedPageView,
    },
  }) as const;

/** An event as the page draws it. */
export type FeedEventRow = Pick<FeedEvent, Exclude<keyof FeedEvent, "__typename">>;
