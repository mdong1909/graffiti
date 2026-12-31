import type {
  CommentPerson,
  ConversationActions,
  ConversationSlots,
} from "@graffiti/client/conversations/slots.ts";
import { commentAnchor } from "@graffiti/shared/conversations/conversations.ts";
import { permalinkHref } from "@graffiti/shared/permalinks.ts";
import { groupReactions, REACTION_EMOJI, toggleReaction } from "@graffiti/shared/reactions.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { PLAIN_COMMENT_PARTS } from "@graffiti/ui/conversations/PlainComments";
import { EmojiReactions } from "@graffiti/ui/EmojiReactions";
import { createContext, use, useMemo } from "react";
import { useFateClient, useView } from "react-fate";
import type { ViewRef } from "react-fate";

import { useSession } from "../../client/auth/session";
import { settleMutation } from "../../client/fate/settle-mutation";
import type { Conversation } from "../../server/fate/server";
import { formatVendorPath, parseVendorConversation } from "./paths";
import {
  CommentAuthorView,
  ConversationReactionsView,
  VendorCommentView,
  VendorConversationView,
  VendorReplyView,
} from "./views";

type ShownReactions = {
  conversation: string;
  /** To every comment of the conversation. */
  reactions: Conversation["reactions"];
};

/** The thread draws a comment's reactions without passing them, so they come from here. */
export const CommentReactionsContext = createContext<ShownReactions | null>(null);

/** What the shared thread draws and does in a vendor's comments. */
export const useConversationSlots = (): ConversationSlots => {
  const fate = useFateClient();
  const { user } = useSession();
  const { email } = user;
  const name = user.name || email;

  return useMemo(() => {
    const { conversation } = fate.mutations;

    const actions: ConversationActions = {
      comment: async ({ comment, into, position }) => {
        const { id, markdown, parentId } = comment;

        const write = {
          input: {
            conversation: comment.conversation,
            id,
            markdown,
            ...(parentId !== null && { parentId }),
          },
          insert: {
            into,
            position,
          },
          optimistic: comment,
        };

        return await settleMutation(
          parentId === null
            ? conversation.comment({ ...write, view: VendorCommentView })
            : conversation.comment({ ...write, view: VendorReplyView }),
        );
      },
      edit: async (id, markdown) =>
        await settleMutation(
          conversation.edit({
            input: {
              id,
              markdown,
            },
            view: VendorReplyView,
          }),
        ),
      remove: async (id) =>
        await settleMutation(
          conversation.delete({
            input: {
              id,
            },
            view: VendorConversationView,
          }),
        ),
      ...NOT_OFFERED,
    };

    return {
      ...PLAIN_COMMENT_PARTS,
      Avatar: CommentAvatar,
      Reactions: CommentReactions,
      actions,
      viewer: {
        email,
        name,
      },
      commentHref: ({ conversation: key, id, parentId }) =>
        permalinkHref(
          commentAnchor(parentId === null ? "comment" : "reply", id),
          formatVendorPath(parseVendorConversation(key) ?? ""),
        ),
    };
  }, [fate, email, name]);
};

/** The server never says that anyone may do these. */
const refuse = async () => await Promise.resolve("You can’t do that here.");

const NOT_OFFERED = {
  restore: refuse,
  report: refuse,
  setNotify: refuse,
  configure: refuse,
};

const isCommentAuthor = (ref: ViewRef<string>): ref is ViewRef<"CommentAuthor"> =>
  ref.__typename === "CommentAuthor";

const CommentAvatar = ({ person, size }: { person: CommentPerson; size: number }) => {
  const { user } = useSession();
  const author = useView(
    CommentAuthorView,
    person.record && isCommentAuthor(person.record) ? person.record : null,
  );
  // One still being saved has no record yet.
  const imageId = author
    ? author.avatarImageId
    : person.email.toLowerCase() === user.email.toLowerCase()
      ? user.avatarImageId
      : null;

  return <AccountAvatar name={person.name} src={formatAvatarUrl(imageId)} size={size} />;
};

const CommentReactions = ({ target, size }: { target: string; size: "sm" | "xs" }) => {
  const fate = useFateClient();
  const { user } = useSession();
  const shown = use(CommentReactionsContext);
  const commentId = target.slice("comment:".length);

  if (!shown) {
    return null;
  }

  const given = shown.reactions.filter((each) => each.commentId === commentId);

  return (
    <EmojiReactions
      groups={groupReactions(given, user.id)}
      viewer={String(user.id)}
      emoji={REACTION_EMOJI}
      size={size}
      onReact={async (picked) => {
        const change = toggleReaction(given, picked, {
          userId: user.id,
          name: user.name || user.email,
        });

        return (
          change &&
          (await settleMutation(
            fate.mutations.conversation.react({
              input: {
                id: commentId,
                emoji: change.emoji,
                isOn: change.isOn,
              },
              optimistic: {
                id: shown.conversation,
                reactions: [
                  ...shown.reactions.filter((each) => each.commentId !== commentId),
                  ...change.shown.map((each) => ({ ...each, commentId })),
                ],
              },
              view: ConversationReactionsView,
            }),
          ))
        );
      }}
    />
  );
};
