import { isCompact, useThreadLook } from "@graffiti/client/conversations/look.ts";
import { pendingComment } from "@graffiti/client/conversations/pending.ts";
import {
  useConversationSlots,
  useConversationViews,
} from "@graffiti/client/conversations/slots.ts";
import type { CommentPerson } from "@graffiti/client/conversations/slots.ts";
import { foldLabel, foldedReplies } from "@graffiti/client/conversations/thread.ts";
import { SendAttempt } from "@graffiti/client/sendAttempt.ts";
import { newCommentId } from "@graffiti/shared/conversations/conversations.ts";
import { Box, Button, Group, Input, Stack } from "@mantine/core";
import { CaretDownIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ComponentProps, KeyboardEvent } from "react";
import { useFateClient, useListView, useView } from "react-fate";
import type { InsertionTarget, ViewRef } from "react-fate";

import { ControlNote } from "../ControlNote.tsx";
import { OverlapStack } from "../OverlapStack.tsx";
import { usePermalinkTargets } from "../permalink.ts";
import { UploadButton } from "../UploadButton.tsx";
import { CommentCard } from "./CommentCard.tsx";
import { useCommentDraft } from "./useCommentDraft.ts";
import { useContinuesComment, useHasReplies } from "./useContinuesComment.ts";

import classes from "./Conversation.module.css";

/** Most faces the fold shows of who's in the replies it hides. */
const FOLD_FACES = 4;

/**
 * The reply box while it's open: a new key starts it afresh with `initial` in the editor (a
 * mention of who it answers, or a refused reply's text) and why it was refused.
 */
type ReplyBoxState = { key: number; initial: string; refused: string | null };

/**
 * A comment and its thread: the comment's card with Reply, then its replies, oldest first and one
 * level deep, and the reply box at the foot when it's open. Reply on a reply answers in the same
 * thread, starting with a mention of its author. A long thread folds to its latest replies under
 * a row of who's in the rest (`foldedReplies`). A new reply shows at once, highlighted, while it
 * saves. In the margin every reply shows, and a one-line Reply box waits at the foot.
 */
export function CommentThread({
  comment: ref,
  previous = null,
  canReply,
  isOwner,
  onReport,
  justPosted,
  saving,
}: {
  comment: ViewRef<"Comment">;
  /** The comment drawn right above it, which it may carry on from. */
  previous?: ViewRef<"Comment"> | null;
  /** The viewer may reply in this conversation. */
  canReply: boolean;
  isOwner: boolean;
  onReport: (id: string) => void;
  justPosted: boolean;
  saving: boolean;
}) {
  const slots = useConversationSlots();
  const { CommentEntryView, CommentReplyListView, CommentView } = useConversationViews();
  const thread = useView(CommentView, ref);
  const comment = useView(CommentEntryView, ref);
  const [replies = []] = useListView(CommentReplyListView, thread.replies);
  const [unfolded, setUnfolded] = useState(false);
  const [box, setBox] = useState<ReplyBoxState | null>(null);
  // The reply the viewer just wrote, highlighted, and whether it's still being saved.
  const [replied, setReplied] = useState<{ id: string; saving: boolean } | null>(null);
  // Here, since a refused reply comes back in a new box.
  const [sending] = useState(() => new SendAttempt(newCommentId));
  const named = usePermalinkTargets();
  const { density } = useThreadLook();
  const margin = density === "margin";
  const folds = foldedReplies(
    replies.map(({ node }) => String(node.id)),
    { unfolded, named, density },
  );
  const hidden = replies.slice(0, folds);
  const shown = replies.slice(folds);
  // Replies stand between two comments, so neither side of them is one block.
  const answered = useHasReplies(previous) || replies.length > 0;
  const continued = useContinuesComment(ref, previous) && !answered;
  const takesReplies = canReply && !comment.hidden && !saving;

  const open = (answering: CommentPerson | null) => {
    // Replying shows the thread being answered.
    setUnfolded(true);
    setBox((current) => ({
      key: (current?.key ?? 0) + 1,
      initial: answering && slots.mention ? slots.mention(answering) : "",
      refused: null,
    }));
  };

  return (
    <CommentCard
      comment={ref}
      isOwner={isOwner}
      onReport={onReport}
      onReply={takesReplies ? () => open(null) : undefined}
      justPosted={justPosted}
      saving={saving}
      continued={continued}
    >
      {(replies.length > 0 || box || (margin && takesReplies)) && (
        <div className={classes.thread}>
          {folds > 0 && (
            <EarlierReplies
              replies={hidden}
              all={folds === replies.length}
              onOpen={() => setUnfolded(true)}
            />
          )}
          {shown.map(({ node }, index) => (
            <Reply
              key={node.id}
              comment={node}
              previous={shown[index - 1]?.node ?? null}
              isOwner={isOwner}
              onReport={onReport}
              onReply={takesReplies ? open : undefined}
              justPosted={replied?.id === node.id}
              saving={replied?.id === node.id && replied.saving}
            />
          ))}
          {box && (
            <ReplyBox
              key={box.key}
              conversation={comment.conversation}
              parent={{ id: comment.id, authorName: comment.authorName }}
              replies={thread.replies}
              sending={sending}
              initial={box.initial}
              refused={box.refused}
              onClose={() => setBox(null)}
              onReplied={(reply) => {
                setReplied(reply);
                if (reply.saving) {
                  setBox(null);
                }
              }}
              onRefused={(markdown, refused) =>
                setBox((current) => ({ key: (current?.key ?? 0) + 1, initial: markdown, refused }))
              }
            />
          )}
          {!box && margin && takesReplies && (
            <ReplyPrompt name={comment.authorName} onOpen={() => open(null)} />
          )}
        </div>
      )}
    </CommentCard>
  );
}

/** A reply in a thread, carrying on from the one above it when they're the same author's. */
function Reply({
  previous,
  ...card
}: Omit<ComponentProps<typeof CommentCard>, "kind" | "continued"> & {
  previous: ViewRef<"Comment"> | null;
}) {
  const continued = useContinuesComment(card.comment, previous);
  return <CommentCard {...card} kind="reply" continued={continued} />;
}

/**
 * The fold above a long thread's latest replies, or in place of all of them in a compact
 * conversation (`all`): who's in them, and how many there are.
 */
function EarlierReplies({
  replies,
  all,
  onOpen,
}: {
  replies: ReadonlyArray<{ node: ViewRef<"Comment"> }>;
  all: boolean;
  onOpen: () => void;
}) {
  const fate = useFateClient();
  const { Avatar } = useConversationSlots();
  const { CommentEntryView } = useConversationViews();
  const people = new Map<string, CommentPerson>();
  for (const { node } of replies) {
    const reply = fate.readView(CommentEntryView, node).value.data;
    people.set(reply.authorEmail, {
      email: reply.authorEmail,
      name: reply.authorName,
      record: reply.author,
    });
  }
  return (
    <button type="button" className={classes.earlier} onClick={onOpen}>
      <OverlapStack
        size={18}
        max={FOLD_FACES}
        items={[...people.values()].map((person) => ({
          key: person.email,
          name: person.name,
          mark: <Avatar person={person} size={18} linked={false} />,
        }))}
        aria-hidden
      />
      <span>{foldLabel(replies.length, all)}</span>
      <CaretDownIcon size={12} />
    </button>
  );
}

/**
 * The margin's closed reply box: one line at the thread's foot that opens the editor, so the
 * thread reads as a conversation still going.
 */
function ReplyPrompt({ name, onOpen }: { name: string; onOpen: () => void }) {
  const { viewer, Avatar } = useConversationSlots();
  return (
    <Group gap={8} wrap="nowrap" className={classes.replyBox}>
      {viewer && <Avatar person={viewer} size={20} linked={false} />}
      <Input
        component="button"
        type="button"
        size="xs"
        pointer
        flex={1}
        miw={0}
        onClick={onOpen}
        onFocus={onOpen}
      >
        <Input.Placeholder>Reply to {firstWord(name)}…</Input.Placeholder>
      </Input>
    </Group>
  );
}

/** "Ada" from "Ada Lovelace", for "Reply to Ada…". */
function firstWord(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

/**
 * The reply box at the foot of a thread: your face, the editor, then Formatting help, Cancel, and
 * Reply. ⌘↵ sends and Esc closes it. Reply shows the reply at once and closes the box; if the
 * server refuses it, the box comes back with its text (`onRefused`) and says why.
 */
function ReplyBox({
  conversation,
  parent,
  replies,
  sending,
  initial,
  refused: lastRefused,
  onClose,
  onReplied,
  onRefused,
}: {
  conversation: string;
  parent: { id: string; authorName: string };
  replies: InsertionTarget<"Comment">;
  /** The reply's ID, the same when a refused one is sent again. */
  sending: SendAttempt;
  initial: string;
  /** Why the reply this box was reopened with was refused. */
  refused: string | null;
  onClose: () => void;
  onReplied: (reply: { id: string; saving: boolean }) => void;
  onRefused: (markdown: string, refused: string) => void;
}) {
  const { actions, viewer, Avatar, Editor, hints } = useConversationSlots();
  const compact = isCompact(useThreadLook().density);
  const draft = useCommentDraft(initial, async (markdown) => {
    if (!viewer) {
      return null;
    }
    const reply = pendingComment({
      id: sending.id(markdown),
      conversation,
      parentId: parent.id,
      author: viewer,
      markdown,
      now: Date.now(),
    });
    onReplied({ id: reply.id, saving: true });
    const refused = await actions
      .comment({ comment: reply, into: replies, position: "after" })
      .catch(() => "Couldn’t reply. Try again.");
    if (refused) {
      onRefused(reply.markdown, refused);
      return refused;
    }
    sending.done();
    onReplied({ id: reply.id, saving: false });
    return null;
  });
  const closeOnEscape = (event: KeyboardEvent) => {
    // A menu open in the editor (a mention's, say) takes Esc first.
    if (event.key === "Escape" && !event.defaultPrevented) {
      onClose();
    }
  };
  return (
    <Stack gap={6} className={classes.replyBox} onKeyDown={closeOnEscape}>
      <Group gap={8} wrap="nowrap" align="flex-start">
        {viewer && <Avatar person={viewer} size={compact ? 20 : 24} linked={false} />}
        <Box flex={1} miw={0}>
          <Editor
            defaultValue={initial}
            {...draft.editor}
            placeholder={`Reply to ${firstWord(parent.authorName)}…`}
            minHeight={36}
            autoFocus
          />
        </Box>
      </Group>
      <Stack gap={6} className={classes.replyFooter}>
        <Group justify="space-between" wrap="nowrap">
          <div>{hints}</div>
          <Group gap={6} wrap="nowrap">
            <Button size="compact-sm" variant="default" onClick={onClose}>
              Cancel
            </Button>
            <UploadButton {...draft.button}>Reply</UploadButton>
          </Group>
        </Group>
        <ControlNote size="xs">{draft.note ?? lastRefused}</ControlNote>
      </Stack>
    </Stack>
  );
}
