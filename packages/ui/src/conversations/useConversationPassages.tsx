import { ThreadLookProvider } from "@graffiti/client/conversations/look.ts";
import type { CommentMarker } from "@graffiti/client/conversations/look.ts";
import {
  useConversationSlots,
  useConversationViews,
} from "@graffiti/client/conversations/slots.ts";
import { CommentPassageView } from "@graffiti/client/conversations/views.ts";
import type { TextQuote } from "@graffiti/shared/conversations/conversations.ts";
import { ChatCircleIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useFateClient, useListView, useLiveView } from "react-fate";
import type { ViewRef } from "react-fate";

import { CommentComposer } from "./CommentComposer.tsx";
import type { CommentPassage, CommentSelectionAction } from "./CommentMarginText.tsx";
import { CommentThread } from "./CommentThread.tsx";
import { ReportCommentModal } from "./ReportCommentModal.tsx";

/** What `useConversationPassages` gives an app to draw in its own `CommentMarginText`. */
export interface ConversationPassages {
  /**
   * The conversation's comments about passages, each with its replies, newest first, and the
   * composer while a selected passage waits for its comment.
   */
  passages: Array<CommentPassage>;
  /** The selection action that opens the composer; null for someone who can't comment. */
  action: CommentSelectionAction | null;
  /** The IDs of the comments in `passages`, which a list of the rest leaves out. */
  placed: ReadonlySet<string>;
  /** The dialog reporting one of its comments, drawn anywhere on the page. */
  dialogs: ReactNode;
}

/** How `useConversationPassages` words and numbers what it adds. */
export interface ConversationPassageOptions {
  /** The composer's placeholder: "Comment on this passage…". */
  placeholder: string;
  /** The selection action's label and icon: Comment by default. */
  action?: { label: string; icon: Icon } | undefined;
  /**
   * Whether each passage is numbered, oldest first. On by default; off where the app numbers its
   * own passages in the same margin, so two numbers never mean different things.
   */
  numbered?: boolean | undefined;
  /** What the app shows beside a comment's byline (`ConversationThread`'s `marker`). */
  marker?: CommentMarker | undefined;
}

const NONE: ReadonlySet<string> = new Set();

/** The anchor of the composer's passage, apart from any comment's ID and the app's own anchors. */
const DRAFT_ANCHOR = "conversation-draft";

/**
 * A conversation's comments about passages of a text, for an app that draws the text in a
 * `CommentMarginText` with passages of its own (an agent reply's annotations): each comment as a
 * passage with its thread, a selection action that opens a composer quoting the selection, and
 * the dialogs its threads open. `ConversationThread` draws its `about` with the same hook. With no
 * conversation (`null`, one still loading or the viewer can't see), it adds nothing.
 *
 * ```tsx
 * const asked = useConversationPassages(conversation, { placeholder: "Ask a coworker…" });
 * <CommentMarginText
 *   passages={[...annotations, ...asked.passages]}
 *   selectionActions={[annotate, ...(asked.action ? [asked.action] : [])]}
 * >
 *   <Markdown>{reply}</Markdown>
 * </CommentMarginText>
 * {asked.dialogs}
 * ```
 */
export function useConversationPassages(
  ref: ViewRef<"Conversation"> | null,
  { placeholder, action, numbered = true, marker }: ConversationPassageOptions,
): ConversationPassages {
  const { actions } = useConversationSlots();
  const { CommentListView, ConversationView } = useConversationViews();
  const conversation = useLiveView(ConversationView, ref);
  const [comments = []] = useListView(CommentListView, conversation?.comments);
  const fate = useFateClient();
  const [draft, setDraft] = useState<TextQuote | null>(null);
  // The comment the viewer just wrote, highlighted so it reads as theirs, and whether it's still
  // being saved.
  const [posted, setPosted] = useState<{ id: string; saving: boolean } | null>(null);
  const [reporting, setReporting] = useState<string | null>(null);
  const look = useMemo(() => ({ density: "margin" as const, marker }), [marker]);

  if (!conversation) {
    return { passages: [], action: null, placed: NONE, dialogs: null };
  }

  // A passage never changes once written, so it's read from what the list already loaded.
  const placed = comments.flatMap(({ node }) => {
    const read = fate.peekView(
      CommentPassageView,
      fate.ref("Comment", node.id, CommentPassageView),
    )?.data;
    return read === undefined || read.quote === null
      ? []
      : [{ node, quote: { text: read.quote, occurrence: read.quoteOccurrence } }];
  });
  const passages = placed.map(({ node, quote }, index): CommentPassage => ({
    anchor: String(node.id),
    quote,
    // The comments come newest first; the oldest is 1.
    n: numbered ? placed.length - index : undefined,
    note: (
      <ThreadLookProvider value={look}>
        <CommentThread
          comment={node}
          canReply={conversation.canReply}
          isOwner={conversation.canConfigure}
          onReport={setReporting}
          justPosted={posted?.id === node.id}
          saving={posted?.id === node.id && posted.saving}
        />
      </ThreadLookProvider>
    ),
  }));
  if (draft !== null) {
    passages.push({
      anchor: DRAFT_ANCHOR,
      quote: draft,
      n: numbered ? placed.length + 1 : undefined,
      state: "active",
      note: (
        <ThreadLookProvider value={look}>
          <CommentComposer
            conversation={conversation.id}
            comments={conversation.comments}
            placeholder={placeholder}
            audience={null}
            quote={draft}
            onCancel={() => setDraft(null)}
            onPosted={(comment) => {
              setPosted(comment);
              if (!comment.saving) {
                setDraft(null);
              }
            }}
          />
        </ThreadLookProvider>
      ),
    });
  }

  return {
    passages,
    action: conversation.canComment
      ? {
          label: action?.label ?? "Comment",
          icon: action?.icon ?? ChatCircleIcon,
          onSelect: setDraft,
        }
      : null,
    placed: new Set(placed.map(({ node }) => String(node.id))),
    dialogs: (
      <ReportCommentModal
        opened={reporting !== null}
        onClose={() => setReporting(null)}
        onReport={async (reason) => (reporting ? actions.report(reporting, reason) : null)}
      />
    ),
  };
}
