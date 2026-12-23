import { useConversationViews } from "@graffiti/client/conversations/slots.ts";
import { continuesMessage } from "@graffiti/shared/messageRun.ts";
import { useListView, useView } from "react-fate";
import type { ViewRef } from "react-fate";

import { useTimeClock } from "../TimeProvider.tsx";

/**
 * Whether a comment or reply carries on from `previous`, the one drawn right above it, so it needs
 * no face or name of its own. A hidden one above it stands alone.
 */
export function useContinuesComment(
  comment: ViewRef<"Comment">,
  previous: ViewRef<"Comment"> | null,
): boolean {
  const { CommentEntryView } = useConversationViews();
  const { timeZone } = useTimeClock();
  const current = useView(CommentEntryView, comment);
  const before = useView(CommentEntryView, previous);
  return (
    before !== null &&
    !before.hidden &&
    continuesMessage(
      { author: current.authorEmail, at: Date.parse(current.createdAt) },
      { author: before.authorEmail, at: Date.parse(before.createdAt) },
      timeZone,
    )
  );
}

/** Whether a comment has replies, which are drawn between it and the comment under it. */
export function useHasReplies(comment: ViewRef<"Comment"> | null): boolean {
  const { CommentReplyListView, CommentView } = useConversationViews();
  const thread = useView(CommentView, comment);
  const [replies = []] = useListView(CommentReplyListView, thread?.replies);
  return replies.length > 0;
}
