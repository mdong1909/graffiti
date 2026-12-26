import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { view } from "react-fate";

import type { Feed, FeedPost } from "../../server/fate/server";
import { BriefFileView, openFileRequest } from "../files/views";

const PAGE_SIZE = 20;

const PostFileListView = {
  items: {
    node: BriefFileView,
  },
} as const;

export const FeedPostView = view<FeedPost>()({
  id: true,
  activeAt: true,
  isOwn: true,
  album: true,
  count: true,
  events: true,
  reactions: true,
  comments: true,
  canComment: true,
  files: PostFileListView,
});

/** What a response changes. A post stays where it is, and as new as it was, until the feed is read again. */
export const FeedPostTalkView = view<FeedPost>()({
  id: true,
  reactions: true,
  comments: true,
});

export const FeedPostListView = {
  args: {
    first: PAGE_SIZE,
  },
  items: {
    node: FeedPostView,
  },
} as const;

export const FeedView = view<Feed>()({
  id: true,
  loadedAt: true,
  readAt: true,
  newCount: true,
  posts: FeedPostListView,
});

/** How far the viewer has read. */
export const FeedReadingView = view<Feed>()({
  id: true,
  readAt: true,
  newCount: true,
});

/** The feed, from the last active post. */
export const feedRequest = () =>
  ({
    feed: {
      view: FeedView,
    },
  }) as const;

/** Home's: the feed with its posts' files, and the file its address opens, which may be on none of them. */
export const homePageRequests = definePageRequests((openFileId?: string) => ({
  feed: feedRequest(),
  openFile: openFileId ? openFileRequest(openFileId) : null,
}));

/** A post without its files, which `FeedList` takes together. */
export type FeedPostRow = Pick<FeedPost, Exclude<keyof FeedPost, "__typename" | "files">>;
