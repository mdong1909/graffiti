import { isCompact, useThreadLook } from "@graffiti/client/conversations/look.ts";
import {
  useConversationSlots,
  useConversationViews,
} from "@graffiti/client/conversations/slots.ts";
import type { CommentPerson } from "@graffiti/client/conversations/slots.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { commentAnchor } from "@graffiti/shared/conversations/conversations.ts";
import { permalinkHref } from "@graffiti/shared/permalinks.ts";
import { ActionIcon, Box, Button, Group, Stack, Text } from "@mantine/core";
import {
  ArrowBendUpLeftIcon,
  CopyIcon,
  FlagIcon,
  LinkSimpleIcon,
  PencilSimpleIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { useState } from "react";
import { useView } from "react-fate";
import type { ViewRef } from "react-fate";

import type { Action } from "../actions.ts";
import { ActionsButton } from "../ActionsButton.tsx";
import { Badge } from "../Badge.tsx";
import { ClockTime } from "../ClockTime.tsx";
import { ConfirmModal } from "../ConfirmModal.tsx";
import { ContextMenu } from "../ContextMenu.tsx";
import { ControlNote } from "../ControlNote.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { PermalinkTime, usePermalinkTarget } from "../permalink.ts";
import { TimePlace } from "../timePlace.ts";
import { UploadButton } from "../UploadButton.tsx";
import { useCommentDraft } from "./useCommentDraft.ts";

import classes from "./Conversation.module.css";

/** How a comment and a reply differ on the page: the reply is smaller and says Replied. */
const KINDS = {
  comment: { face: 32, verb: "Commented", reactions: "sm", buttonSize: "compact-sm", icon: 14 },
  reply: { face: 24, verb: "Replied", reactions: "xs", buttonSize: "compact-xs", icon: 12 },
} as const;

/** The same in a compact conversation: one small face size for both. */
const COMPACT_KINDS = {
  comment: { ...KINDS.comment, face: 20, reactions: "xs", buttonSize: "compact-xs", icon: 12 },
  reply: { ...KINDS.reply, face: 20 },
} as const;

/**
 * One comment or reply: who wrote it and when, what it says, its reactions, and Reply when
 * `onReply` is given. Its author can edit and delete it, the conversation's owner delete it, and
 * anyone else report it. Moderators see a hidden one marked, with Restore and Delete. One the
 * viewer `justPosted` is scrolled to and highlighted, and has no reactions, Reply, or link while
 * it's `saving`. A comment's thread comes in as `children`, under its text. One `continued` from
 * the same author's comment above it draws its text alone, with its time where the face would be on
 * hover, unless its head has more to say: it was edited or hidden, or the app marks it.
 */
export function CommentCard({
  comment: ref,
  kind = "comment",
  isOwner,
  onReport,
  onReply,
  justPosted = false,
  saving = false,
  continued = false,
  children,
}: {
  comment: ViewRef<"Comment">;
  kind?: "comment" | "reply";
  /** The viewer owns the conversation. */
  isOwner: boolean;
  onReport: (id: string) => void;
  /** Opens the thread's reply box, answering this comment or this reply's author. */
  onReply?: ((author: CommentPerson) => void) | undefined;
  justPosted?: boolean;
  saving?: boolean;
  /** Carries on from the comment above it: `useContinuesComment`. */
  continued?: boolean;
  children?: ReactNode;
}) {
  const slots = useConversationSlots();
  const { actions, Avatar, Body, Byline, Editor, Reactions } = slots;
  const comment = useView(useConversationViews().CommentEntryView, ref);
  const { density, marker } = useThreadLook();
  const compact = isCompact(density);
  const look = (compact ? COMPACT_KINDS : KINDS)[kind];
  const author: CommentPerson = {
    email: comment.authorEmail,
    name: comment.authorName,
    record: comment.author,
  };
  const mine = slots.viewer !== null && slots.viewer.email.toLowerCase() === comment.authorEmail;
  const anchor = commentAnchor(kind, comment.id);
  const target = usePermalinkTarget(anchor, justPosted);
  const [editing, setEditing] = useState(false);
  const draft = useCommentDraft(comment.markdown, async (markdown) => {
    const failed = await actions.edit(comment.id, markdown);
    if (!failed) {
      setEditing(false);
    }
    return failed;
  });
  // A moderator's Delete under a hidden comment asks first too; the modal shows its own error.
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const restore = usePendingAction(() => actions.restore(comment.id));
  const error = draft.error ?? restore.error;
  const moderating = comment.hidden && comment.canRestore;
  // A hidden comment's moderators get Restore and Delete under it instead.
  const menuDelete = comment.canDelete && !moderating;
  const recorded = !mine && comment.moderatingAs !== null;
  const deleteTitle = mine ? `Delete your ${kind}?` : `Delete ${comment.authorName}’s ${kind}?`;
  const note = deleteNote({ mine, isOwner, recorded, kind, author: comment.authorName });

  const marked = marker?.({
    id: comment.id,
    parentId: comment.parentId,
    authorEmail: comment.authorEmail,
  });
  const headless = continued && !editing && !comment.hidden && !comment.editedAt && !marked;
  const text = (
    <div className={classes.body}>
      <Body markdown={comment.markdown} />
    </div>
  );

  const commentActions = (): ReadonlyArray<Action> => [
    ...(slots.commentHref && !saving
      ? [
          {
            label: "Copy link",
            icon: LinkSimpleIcon,
            group: "copy",
            copy: new URL(slots.commentHref(comment), window.location.href).href,
          } satisfies Action,
        ]
      : []),
    { label: "Copy text", icon: CopyIcon, group: "copy", copy: comment.markdown },
    ...(comment.canEdit
      ? [
          {
            label: "Edit",
            icon: PencilSimpleIcon,
            group: "other",
            asks: true,
            onSelect: () => {
              draft.setDraft(comment.markdown);
              setEditing(true);
            },
          } satisfies Action,
        ]
      : []),
    ...(comment.canReport
      ? [
          {
            label: "Report",
            icon: FlagIcon,
            group: "other",
            asks: true,
            onSelect: () => onReport(comment.id),
          } satisfies Action,
        ]
      : []),
    ...(menuDelete
      ? [
          {
            label: kind === "comment" ? "Delete comment" : "Delete reply",
            icon: TrashIcon,
            group: "destructive",
            confirm: {
              title: deleteTitle,
              body: note,
              action: "Delete",
              loadingLabel: "Deleting…",
              onConfirm: () => actions.remove(comment.id),
            },
          } satisfies Action,
        ]
      : []),
  ];

  // The thread sits outside the comment's own row, so its menu, its ⋯, and its reactions' hover
  // don't reach into its replies, which have their own.
  return (
    <div
      {...target}
      className={`${kind === "comment" ? classes.comment : classes.reply} ${target.className}`}
      data-compact={compact || undefined}
      data-margin={density === "margin" || undefined}
      data-continued={headless || undefined}
    >
      <ContextMenu actions={commentActions} enabled={!editing}>
        <div
          className={kind === "comment" ? classes.commentRow : classes.replyRow}
          data-hidden={comment.hidden || undefined}
        >
          {headless ? (
            <Box w={look.face} className={classes.gutter}>
              <TimePlace value="gutter">
                <PermalinkTime value={permalinkHref(anchor)}>
                  <ClockTime at={Date.parse(comment.createdAt)} timeOnly verb={look.verb} />
                </PermalinkTime>
              </TimePlace>
            </Box>
          ) : (
            <Avatar person={author} size={look.face} />
          )}
          <Box className={`${classes.content} reactions-hover`}>
            <div className={classes.header}>
              {/* The marker wraps under the name and time when the row is narrow, so it never squeezes the name. */}
              {headless ? (
                text
              ) : (
                <div className={classes.byline}>
                  <TimePlace value="conversation">
                    <Byline
                      person={author}
                      at={Date.parse(comment.createdAt)}
                      anchor={anchor}
                      verb={look.verb}
                      edited={Boolean(comment.editedAt)}
                    >
                      {comment.hidden && (
                        <Badge size="xs" tone="danger">
                          {comment.canRestore && comment.reports > 0
                            ? `Hidden, ${comment.reports} ${comment.reports === 1 ? "report" : "reports"}`
                            : "Hidden"}
                        </Badge>
                      )}
                    </Byline>
                  </TimePlace>
                  {marked}
                </div>
              )}
              {!editing && (
                // Compact keeps Reply and the reactions here too, shown on hover or focus.
                <Group gap={2} wrap="nowrap" className={compact ? classes.hoverActions : undefined}>
                  {compact && !comment.hidden && !saving && Reactions && (
                    <Reactions target={`comment:${comment.id}`} size={look.reactions} />
                  )}
                  {compact && onReply && !comment.hidden && !saving && (
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      size="sm"
                      aria-label={`Reply to ${comment.authorName}`}
                      onClick={() => onReply(author)}
                    >
                      <ArrowBendUpLeftIcon size={14} />
                    </ActionIcon>
                  )}
                  <ActionsButton
                    size="sm"
                    actions={commentActions}
                    label={
                      mine ? `More for your ${kind}` : `More for ${comment.authorName}’s ${kind}`
                    }
                  />
                </Group>
              )}
            </div>
            {editing ? (
              <Stack gap={6}>
                <Editor
                  defaultValue={comment.markdown}
                  {...draft.editor}
                  minHeight={60}
                  autoFocus
                />
                <Group gap="xs" justify="flex-end">
                  <Button size="compact-sm" variant="default" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                  <UploadButton {...draft.button} disabled={!draft.draft.trim()}>
                    Save
                  </UploadButton>
                </Group>
              </Stack>
            ) : (
              !headless && text
            )}
            {comment.reported && (
              <Text size="xs" c="dimmed">
                You reported this {kind}.
              </Text>
            )}
            {moderating && (
              <Moderation
                as={comment.moderatingAs}
                restoring={restore.pending}
                onRestore={() => void restore.run()}
                onDelete={() => setConfirmingDelete(true)}
              />
            )}
            <ControlNote size="xs">{error}</ControlNote>
            {!compact && !comment.hidden && !editing && !saving && (
              <Group gap={2} wrap="nowrap" align="flex-start">
                {onReply && (
                  <Button
                    variant="subtle"
                    color="gray"
                    size={look.buttonSize}
                    leftSection={<ArrowBendUpLeftIcon size={look.icon} />}
                    className={classes.replyButton}
                    onClick={() => onReply(author)}
                  >
                    Reply
                  </Button>
                )}
                {/* After Reply: the reactions, then the add button. */}
                {Reactions && <Reactions target={`comment:${comment.id}`} size={look.reactions} />}
              </Group>
            )}
          </Box>
          <ConfirmModal
            opened={confirmingDelete}
            onClose={() => setConfirmingDelete(false)}
            title={deleteTitle}
            action="Delete"
            loadingLabel="Deleting…"
            onConfirm={() => actions.remove(comment.id)}
          >
            {note}
          </ConfirmModal>
        </div>
      </ContextMenu>
      {children && <div className={classes.threadSpace}>{children}</div>}
    </div>
  );
}

/**
 * Restore and Delete under a hidden comment, for its moderators: plain buttons and a line saying
 * what's recorded for one of the subject's own moderators (a team's lead), and the app's
 * moderator buttons, which say it themselves, for an admin.
 */
function Moderation({
  as,
  restoring,
  onRestore,
  onDelete,
}: {
  as: "admin" | "subject" | null;
  restoring: boolean;
  onRestore: () => void;
  onDelete: () => void;
}) {
  const { ModeratorButton } = useConversationSlots();
  if (as === "subject" || !ModeratorButton) {
    return (
      <Group gap="xs">
        <LoadingButton
          size="compact-xs"
          variant="default"
          loading={restoring}
          loadingLabel="Restoring…"
          onClick={onRestore}
        >
          Restore
        </LoadingButton>
        <Button size="compact-xs" variant="default" color="red" onClick={onDelete}>
          Delete
        </Button>
        <Text size="xs" c="dimmed" component="div">
          Either is recorded in the audit log, and the author gets notified.
        </Text>
      </Group>
    );
  }
  return (
    <Group gap="xs">
      <ModeratorButton
        audit="Shows it again and dismisses its reports. The author gets notified, and it’s recorded in the audit log."
        loading={restoring}
        loadingLabel="Restoring…"
        onClick={onRestore}
      >
        Restore
      </ModeratorButton>
      <ModeratorButton
        audit="Deletes it. The author gets notified, and it’s recorded in the audit log."
        onClick={onDelete}
      >
        Delete
      </ModeratorButton>
    </Group>
  );
}

/**
 * What deleting does, said in the confirmation: gone for everyone, a comment with its replies,
 * and when a moderator deletes someone else's, that its author is told and it's recorded.
 */
function deleteNote({
  mine,
  isOwner,
  recorded,
  kind,
  author,
}: {
  mine: boolean;
  isOwner: boolean;
  recorded: boolean;
  kind: "comment" | "reply";
  author: string;
}) {
  const removed = kind === "comment" ? "It’s removed with its replies" : "It’s removed";
  if (mine || (isOwner && !recorded)) {
    return `${removed} for everyone.`;
  }
  return `${removed} for everyone. ${author} gets notified, and it’s recorded in the audit log.`;
}
