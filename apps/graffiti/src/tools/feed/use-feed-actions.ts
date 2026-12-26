import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import type { REACTION_EMOJI } from "./schema";
import { FeedPostTalkView, FeedReadingView } from "./views";
import type { FeedPostRow } from "./views";

type Reaction = {
  emoji: (typeof REACTION_EMOJI)[number];
  isOn: boolean;
  /** Everyone's once it's saved, to show at once. */
  shown: FeedPostRow["reactions"];
};

type CommentReaction = Omit<Reaction, "shown"> & {
  commentId: string;
  /** All the post's comments once it's saved, to show at once. */
  shown: FeedPostRow["comments"];
};

/** What people do in the feed. Each resolves to what to say when it didn't work. */
export const useFeedActions = () => {
  const fate = useFateClient();

  return {
    react: async (id: string, { emoji, isOn, shown }: Reaction) =>
      await settle(
        fate.mutations.feedPost.react({
          input: {
            id,
            emoji,
            isOn,
          },
          optimistic: {
            reactions: shown,
          },
          view: FeedPostTalkView,
        }),
      ),
    reactToComment: async (id: string, { commentId, emoji, isOn, shown }: CommentReaction) =>
      await settle(
        fate.mutations.feedPost.reactToComment({
          input: {
            id,
            commentId,
            emoji,
            isOn,
          },
          optimistic: {
            comments: shown,
          },
          view: FeedPostTalkView,
        }),
      ),
    comment: async (id: string, text: string) =>
      await settle(
        fate.mutations.feedPost.comment({
          input: {
            id,
            text,
          },
          view: FeedPostTalkView,
        }),
      ),
    deleteComment: async (id: string, commentId: string) =>
      await settle(
        fate.mutations.feedPost.deleteComment({
          input: {
            id,
            commentId,
          },
          view: FeedPostTalkView,
        }),
      ),
    // Not worth an error: what's new stays new, and the next visit tries again.
    read: async (upTo: number) => {
      await fate.mutations.feed
        .read({
          input: {
            upTo,
          },
          view: FeedReadingView,
        })
        .catch(() => {});
    },
  };
};

const settle = async (write: Parameters<typeof unwrapMutation>[0]) => {
  try {
    await unwrapMutation(write);

    return null;
  } catch (error) {
    return AppError.parseError(error).userMessage ?? "Couldn’t save it. Try again.";
  }
};
