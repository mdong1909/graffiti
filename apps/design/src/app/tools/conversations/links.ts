import {
  commentAnchor,
  parseConversationKey,
} from "@graffiti/shared/conversations/conversations.ts";
import { permalinkHref } from "@graffiti/shared/permalinks.ts";

/**
 * Where Graffiti's conversations live: the page of the subject a key names. Plain functions for
 * the browser and the worker, so events, Copy link, and notifications agree.
 */

/** The page a conversation is on, or null for a kind Graffiti doesn't comment on. */
export function conversationHref(key: string): string | null {
  const subject = parseConversationKey(key);
  switch (subject?.kind) {
    case "person":
      return `/~${encodeURIComponent(subject.id)}`;
    case "team":
      return `/+${encodeURIComponent(subject.id)}`;
    case "sketch":
      // A sketch in a collection keeps its slash: `/sketches/void-apps/marks`.
      return `/sketches/${subject.id.split("/").map(encodeURIComponent).join("/")}`;
    default:
      return null;
  }
}

/** Where one comment or reply is: its subject's page, scrolled to it (`#comment-…`, `#reply-…`). */
export function commentHref(comment: {
  conversation: string;
  id: string;
  parentId: string | null;
}): string | null {
  const page = conversationHref(comment.conversation);
  return page
    ? permalinkHref(commentAnchor(comment.parentId ? "reply" : "comment", comment.id), page)
    : null;
}
