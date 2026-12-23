import type { TextQuote } from "@graffiti/shared/conversations/conversations.ts";

import type { PendingComment } from "./slots.ts";

/** What a new comment or reply starts from. */
interface CommentDraft {
  /** From `newCommentId`. */
  id: string;
  conversation: string;
  author: { email: string; name: string };
  markdown: string;
  now: number;
  /** The comment a reply answers; left out for a comment. */
  parentId?: string | undefined;
  /** The passage of the subject's text a comment is about; left out for one about all of it. */
  quote?: TextQuote | undefined;
}

/**
 * A comment as it shows while it's being saved: the author's own, with nothing to act on yet,
 * and for a comment an empty thread of replies.
 */
export function pendingComment({
  id,
  conversation,
  author,
  markdown,
  now,
  parentId,
  quote,
}: CommentDraft): PendingComment {
  return {
    id,
    conversation,
    parentId: parentId ?? null,
    authorEmail: author.email.trim().toLowerCase(),
    authorName: author.name,
    author: null,
    markdown,
    quote: quote?.text ?? null,
    quoteOccurrence: quote?.occurrence ?? 0,
    createdAt: new Date(now).toISOString(),
    editedAt: null,
    hidden: false,
    canEdit: false,
    canDelete: false,
    canReport: false,
    reported: false,
    reports: 0,
    canRestore: false,
    moderatingAs: null,
    replies: [],
  };
}
