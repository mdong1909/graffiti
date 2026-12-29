import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { dataView } from "@nkzw/fate/server";

import type { FateContext } from "../../server/fate/context";
import { readRecord, viewerMutation } from "../../server/fate/define";
import type { FateSelection } from "../../server/fate/define";
import { addPostFiles, getFileFields } from "./add-post-files.server";
import { EMPTY_PAGE, feedDataView, feedPostDataView, getFeedReader } from "./fate.server";
import { findPostsByIds, findPostTalk, findReadablePosts, findReading } from "./find-posts.server";
import type { PostTalk } from "./find-posts.server";
import {
  commentOnPost,
  deletePostComment,
  reactToComment,
  reactToPost,
  readFeed,
} from "./respond.server";
import {
  ZCommentFeedPostSchema,
  ZDeleteFeedPostCommentSchema,
  ZReactFeedPostCommentSchema,
  ZReactFeedPostSchema,
  ZReadFeedSchema,
} from "./schema";

export const feedMutations = {
  "feedPost.react": viewerMutation({
    type: "FeedPost",
    input: ZReactFeedPostSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await reactToPost(viewer.id, input);

      return await readPost(ctx, input.id, selection);
    },
  }),

  "feedPost.comment": viewerMutation({
    type: "FeedPost",
    input: ZCommentFeedPostSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await commentOnPost(viewer.id, input);

      return await readPost(ctx, input.id, selection);
    },
  }),

  "feedPost.deleteComment": viewerMutation({
    type: "FeedPost",
    input: ZDeleteFeedPostCommentSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await deletePostComment(viewer.id, input);

      const reader = await getFeedReader(ctx);

      // The post goes with the comment when that was all it was about.
      if (reader && (await findReadablePosts(reader, [input.id])).length === 0) {
        return await readRecord(
          ctx,
          postTalkDataView,
          { id: input.id, reactions: [], comments: [], sharedWith: [] },
          selection,
        );
      }

      return await readPost(ctx, input.id, selection);
    },
  }),

  "feedPost.reactToComment": viewerMutation({
    type: "FeedPost",
    input: ZReactFeedPostCommentSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await reactToComment(viewer.id, input);

      return await readPost(ctx, input.id, selection);
    },
  }),

  "feed.read": viewerMutation({
    type: "Feed",
    input: ZReadFeedSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await readFeed(viewer.id, input.upTo);

      const reader = await getFeedReader(ctx);

      if (!reader) {
        throw notFound();
      }

      return await readRecord(
        ctx,
        feedDataView,
        {
          id: String(reader.estateId),
          ...(await findReading(reader)),
          posts: EMPTY_PAGE,
        },
        selection,
      );
    },
  }),
};

const readPost = async (ctx: FateContext, id: string, selection: FateSelection) => {
  const reader = await getFeedReader(ctx);

  if (selection.select.every(isOfTalk)) {
    const talk = reader && (await findPostTalk(reader, id));

    if (!talk) {
      throw notFound();
    }

    return await readRecord(ctx, postTalkDataView, talk, selection);
  }

  const [post] = reader ? await findPostsByIds(reader, [id]) : [];

  if (!post) {
    throw notFound();
  }

  const [shown] = await addPostFiles(ctx, [post], {
    fields: getFileFields(selection.select, "files"),
  });

  return await readRecord(ctx, feedPostDataView, shown, selection);
};

/** What the feed asks for after a response, which needs none of the post's events, counts and links. */
const postTalkDataView = dataView<PostTalk>("FeedPost")({
  id: true,
  reactions: true,
  comments: true,
  sharedWith: true,
});

/** The browser also names what is inside a field it has already shown, as in `reactions.emoji`. */
const isOfTalk = (path: string) => path.split(".")[0] in postTalkDataView.fields;

const notFound = () =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message: "Post not found",
  });
