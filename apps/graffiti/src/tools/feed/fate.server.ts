import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import type { FateContext } from "../../server/fate/context";
import { fateType } from "../../server/fate/define";
import { fileDataView } from "../files/fate.server";
import type { FileRecord } from "../files/fate.server";
import { addPostFiles, getFileFields } from "./add-post-files.server";
import type { FeedPostWithFiles } from "./add-post-files.server";
import {
  findPosts,
  findPostsByIds,
  findReading,
  getPostCursor,
  parsePostCursor,
} from "./find-posts.server";
import type { FeedReader } from "./find-posts.server";

const MAX_PAGE_SIZE = 50;

export const feedPostDataView = dataView<FeedPostWithFiles>("FeedPost")({
  id: true,
  activeAt: true,
  isOwn: true,
  album: true,
  count: true,
  issue: true,
  state: true,
  events: true,
  reactions: true,
  comments: true,
  canComment: true,
  isReadOnly: true,
  sharedWith: true,
  files: list(fileDataView),
});

export type FeedPost = Entity<typeof feedPostDataView, "FeedPost", { files: Array<FileRecord> }>;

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
    node: FeedPostWithFiles;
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
        estateId: membership.estateId,
        role: membership.role,
        isAdmin: membership.isAdmin,
        vendorId: membership.vendorId,
        userId: ctx.viewer.id,
      }
    : null;
};

export const feedPostType = fateType<FeedPostWithFiles>({
  view: feedPostDataView,
  byIds: async ({ ctx, ids, plan }) => {
    const reader = await getFeedReader(ctx);

    return reader
      ? await addPostFiles(ctx, await findPostsByIds(reader, ids), {
          fields: getFileFields(plan.selectedPaths, "files"),
        })
      : [];
  },
  root: {
    name: "feedPost",
    id: (_ctx, args) => (typeof args?.id === "string" ? args.id : null),
  },
});

/** What happened in the viewer's team, a page of posts at a time. An id naming another team loads nothing. */
export const feedType = fateType<FeedRecord>({
  view: feedDataView,
  maxPageSize: MAX_PAGE_SIZE,
  byIds: async ({ ctx, ids, plan }) => {
    const reader = await getFeedReader(ctx);
    const id = String(reader?.estateId);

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
        posts: window
          ? await findPage(ctx, reader, {
              ...window,
              fileFields: getFileFields(plan.selectedPaths, "posts.files"),
            })
          : EMPTY_PAGE,
      },
    ];
  },
  root: {
    name: "feed",
    id: async (ctx) => {
      const membership = await ctx.getMembership();

      return membership ? String(membership.estateId) : null;
    },
  },
});

/** `take` is one more than the page has, to tell whether there's another. */
const findPage = async (
  ctx: FateContext,
  reader: FeedReader,
  { cursor, take, fileFields }: { cursor?: string; take: number; fileFields: Array<string> },
): Promise<FeedPage> => {
  const after = cursor === undefined ? undefined : parsePostCursor(cursor);

  if (after === null) {
    return EMPTY_PAGE;
  }

  const found = await findPosts(reader, { after, take });
  const posts = await addPostFiles(ctx, found.slice(0, take - 1), { fields: fileFields });
  const items = posts.map((node) => ({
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
