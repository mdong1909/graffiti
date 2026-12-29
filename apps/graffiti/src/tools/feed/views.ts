import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { view } from "react-fate";

import type { Feed, FeedPost } from "../../server/fate/server";
import { OPEN_FILE_PARAM } from "../files/paths";
import { BriefFileView, openFileRequest } from "../files/views";
import { POST_PARAM } from "./paths";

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
  issue: true,
  state: true,
  events: true,
  reactions: true,
  comments: true,
  canComment: true,
  isReadOnly: true,
  sharedWith: true,
  files: PostFileListView,
});

/** What a response changes. A post stays where it is, and as new as it was, until the feed is read again. */
export const FeedPostTalkView = view<FeedPost>()({
  id: true,
  reactions: true,
  comments: true,
  sharedWith: true,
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

/** One post, from the first ones or long ago. */
export const feedPostRequest = (id: string) =>
  ({
    feedPost: {
      args: {
        id,
      },
      view: FeedPostView,
    },
  }) as const;

type HomeAddress = {
  /** The file it opens, which may be on none of the posts. */
  fileId: string | null;
  /** The post it shows first. */
  postId: string | null;
};

export const readHomeAddress = (searchParams: URLSearchParams): HomeAddress => ({
  fileId: searchParams.get(OPEN_FILE_PARAM),
  postId: searchParams.get(POST_PARAM),
});

/** Home's: the feed with its posts' files, and what its address names. */
export const homePageRequests = definePageRequests(({ fileId, postId }: HomeAddress) => ({
  feed: feedRequest(),
  openFile: fileId ? openFileRequest(fileId) : null,
  post: postId ? feedPostRequest(postId) : null,
}));

/** A post without its files, which `FeedList` takes together. */
export type FeedPostRow = Pick<FeedPost, Exclude<keyof FeedPost, "__typename" | "files">>;
