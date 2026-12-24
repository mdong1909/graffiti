import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { fateType } from "../../server/fate/define";
import { findEvents } from "./find-events.server";
import type { FeedEventRecord } from "./find-events.server";
import { feedPageId, parseFeedPageId } from "./page-id";

export const feedEventDataView = dataView<FeedEventRecord>("FeedEvent")({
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

export type FeedEvent = Entity<typeof feedEventDataView, "FeedEvent">;

type FeedPageRecord = {
  id: string;
  events: Array<FeedEventRecord>;
  total: number;
};

export const feedPageDataView = dataView<FeedPageRecord>("FeedPage")({
  id: true,
  events: list(feedEventDataView),
  total: true,
});

export type FeedPage = Entity<typeof feedPageDataView, "FeedPage", { events: Array<FeedEvent> }>;

/** Read only as part of a page. */
export const feedEventType = fateType<FeedEventRecord>({
  view: feedEventDataView,
  byIds: async () => [],
});

/** Pages of what happened in the viewer's team. An id naming another team loads nothing. */
export const feedPageType = fateType<FeedPageRecord>({
  view: feedPageDataView,
  byIds: async ({ ctx, ids }) => {
    const membership = await ctx.getMembership();

    if (!membership) {
      return [];
    }

    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = parseFeedPageId(id);

        if (!filters || filters.teamId !== membership.teamId) {
          return null;
        }

        return {
          id,
          ...(await findEvents({
            ...filters,
            role: membership.role,
          })),
        };
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: "feed",
    id: async (ctx, args) => {
      const membership = await ctx.getMembership();

      return membership ? feedPageId(membership.teamId, args) : null;
    },
  },
});

export default [feedEventType, feedPageType];
