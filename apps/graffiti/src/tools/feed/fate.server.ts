import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import type { FateContext } from "../../server/fate/context";
import { fateType } from "../../server/fate/define";
import {
  findPosts,
  findPostsByIds,
  findReading,
  getPostCursor,
  parsePostCursor,
} from "./find-posts.server";
import type { FeedPostRecord, FeedReader } from "./find-posts.server";

const MAX_PAGE_SIZE = 50;

export const feedPostDataView = dataView<FeedPostRecord>("FeedPost")({
  id: true,
  activeAt: true,
  isOwn: true,
  album: true,
  count: true,
  events: true,
  reactions: true,
  comments: true,
  canComment: true,
});

export type FeedPost = Entity<typeof feedPostDataView, "FeedPost">;

type FeedRecord = {
  /** The team's. */
  id: string;
  /** When this was read, in ms since the epoch: what `feed.read` is told once the viewer has read it. */
  loadedAt: number;
  /** Up to when the viewer had read, or null before they ever have. */
  readAt: number | null;
  /** How many posts someone else has made active since. */
  newCount: number;
  /** A page fate passes on as it is: a cursor it made from a post's id would lose the place of a post that moves. */
  posts: FeedPage;
};

type FeedPage = {
  items: Array<{
    cursor: string;
    node: FeedPostRecord;
  }>;
  pagination: {
    hasNext: boolean;
    hasPrevious: boolean;
    nextCursor?: string;
  };
};

export const feedDataView = dataView<FeedRecord>("Feed")({
  id: true,
  loadedAt: true,
  readAt: true,
  newCount: true,
  posts: list(feedPostDataView),
});

export type Feed = Entity<typeof feedDataView, "Feed", { posts: Array<FeedPost> }>;

/** Who is reading, or null without a membership. */
export const getFeedReader = async (ctx: FateContext): Promise<FeedReader | null> => {
  const membership = await ctx.getMembership();

  return membership && ctx.viewer
    ? {
        teamId: membership.teamId,
        role: membership.role,
        isAdmin: membership.isAdmin,
        userId: ctx.viewer.id,
      }
    : null;
};

export const feedPostType = fateType<FeedPostRecord>({
  view: feedPostDataView,
  byIds: async ({ ctx, ids }) => {
    const reader = await getFeedReader(ctx);

    return reader ? await findPostsByIds(reader, ids) : [];
  },
});

/** What happened in the viewer's team, a page of posts at a time. An id naming another team loads nothing. */
export const feedType = fateType<FeedRecord>({
  view: feedDataView,
  maxPageSize: MAX_PAGE_SIZE,
  byIds: async ({ ctx, ids, plan }) => {
    const reader = await getFeedReader(ctx);
    const id = String(reader?.teamId);

    if (!reader || !ids.includes(id)) {
      return [];
    }

    const window = plan.root.relations.get("posts")?.window;

    if (window?.direction === "backward") {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "The feed only goes back in time",
      });
    }

    const reading = await findReading(reader);

    return [
      {
        id,
        ...reading,
        posts: window ? await findPage(reader, window) : EMPTY_PAGE,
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

/** `take` is one more than the page has, to tell whether there's another. */
const findPage = async (
  reader: FeedReader,
  { cursor, take }: { cursor?: string; take: number },
): Promise<FeedPage> => {
  const after = cursor === undefined ? undefined : parsePostCursor(cursor);

  if (after === null) {
    return EMPTY_PAGE;
  }

  const found = await findPosts(reader, { after, take });
  const items = found.slice(0, take - 1).map((node) => ({
    cursor: getPostCursor(node),
    node,
  }));

  return {
    items,
    pagination: {
      hasNext: found.length >= take,
      hasPrevious: cursor !== undefined,
      nextCursor: items.at(-1)?.cursor,
    },
  };
};

export const EMPTY_PAGE: FeedPage = {
  items: [],
  pagination: {
    hasNext: false,
    hasPrevious: false,
  },
};

export default [feedPostType, feedType];
