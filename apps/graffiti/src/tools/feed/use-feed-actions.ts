import type { ReactionEmoji } from "@graffiti/shared/reactions.ts";
import { useFateClient } from "react-fate";

import { settleMutation } from "../../client/fate/settle-mutation";
import { FeedPostTalkView, FeedReadingView } from "./views";
import type { FeedPostRow } from "./views";

type Reaction = {
  emoji: ReactionEmoji;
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
      await settleMutation(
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
      await settleMutation(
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
      await settleMutation(
        fate.mutations.feedPost.comment({
          input: {
            id,
            text,
          },
          view: FeedPostTalkView,
        }),
      ),
    deleteComment: async (id: string, commentId: string) =>
      await settleMutation(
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
