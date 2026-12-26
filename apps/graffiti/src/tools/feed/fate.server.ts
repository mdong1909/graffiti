import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { fateType } from "../../server/fate/define";
import { findEvents } from "./find-events.server";
import type { FeedEventRecord } from "./find-events.server";

/** The most events a list may ask for at once. A person's page shares it, since it shares the list's view. */
export const MAX_EVENTS_PAGE_SIZE = 100;

export const feedEventDataView = dataView<FeedEventRecord>("FeedEvent")({
  id: true,
  tool: true,
  kind: true,
  actorName: true,
  title: true,
  sentence: true,
  detail: true,
  href: true,
  at: true,
});

export type FeedEvent = Entity<typeof feedEventDataView, "FeedEvent">;

type FeedRecord = {
  /** The team's. */
  id: string;
  events: Array<FeedEventRecord>;
};

export const feedDataView = dataView<FeedRecord>("Feed")({
  id: true,
  events: list(feedEventDataView),
});

export type Feed = Entity<typeof feedDataView, "Feed", { events: Array<FeedEvent> }>;

/** Read only as part of the feed. */
export const feedEventType = fateType<FeedEventRecord>({
  view: feedEventDataView,
  byIds: async () => [],
});

/** What happened in the viewer's team, a page of events at a time. An id naming another team loads nothing. */
export const feedType = fateType<FeedRecord>({
  view: feedDataView,
  maxPageSize: MAX_EVENTS_PAGE_SIZE,
  byIds: async ({ ctx, ids, plan }) => {
    const membership = await ctx.getMembership();
    const id = String(membership?.teamId);

    if (!membership || !ids.includes(id)) {
      return [];
    }

    const window = plan.root.relations.get("events")?.window;

    if (window?.direction === "backward") {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "The feed only goes back in time",
      });
    }

    return [
      {
        id,
        events: window
          ? await findEvents({
              teamId: membership.teamId,
              access: membership,
              after: window.cursor,
              take: window.take,
            })
          : [],
      },
    ];
  },
  root: {
    name: "feed",
    id: async (ctx) => {
      const membership = await ctx.getMembership();

      return membership ? String(membership.teamId) : null;
    },
  },
});

export default [feedEventType, feedType];
