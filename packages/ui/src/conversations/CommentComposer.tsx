import { isCompact, useThreadLook } from "@graffiti/client/conversations/look.ts";
import { pendingComment } from "@graffiti/client/conversations/pending.ts";
import { useConversationSlots } from "@graffiti/client/conversations/slots.ts";
import { SendAttempt } from "@graffiti/client/sendAttempt.ts";
import type { TextQuote } from "@graffiti/shared/conversations/conversations.ts";
import { newCommentId } from "@graffiti/shared/conversations/conversations.ts";
import { Box, Button, Group, Stack } from "@mantine/core";
import { useState } from "react";
import type { ReactNode } from "react";
import type { InsertionTarget } from "react-fate";

import { ControlNote } from "../ControlNote.tsx";
import { UploadButton } from "../UploadButton.tsx";
import { useCommentDraft } from "./useCommentDraft.ts";

import classes from "./Conversation.module.css";

/** How tall the composer's editor starts, shared with its placeholder. */
export const COMPOSER_HEIGHT = 60;

/** A compact or margin conversation's composer: one line until it's focused. */
const COMPACT_COMPOSER_HEIGHT = 32;

/**
 * Writing a comment: your face and the editor, then Formatting help, who will see it, and Post.
 * Post puts the comment at the top of the conversation at once and clears the editor, and stays
 * busy until the server has it. If it fails, the comment comes back out and its text goes back in
 * the editor. `onPosted` hears about the new comment as it's shown and once it's saved. Given a
 * `quote`, the comment is about that passage of the subject's text, the editor takes the focus,
 * since someone just chose to comment on what they selected, and `onCancel` adds Cancel.
 */
export function CommentComposer({
  conversation,
  comments,
  placeholder,
  audience,
  quote,
  onCancel,
  onPosted,
}: {
  conversation: string;
  comments: InsertionTarget<"Comment">;
  /** "Write on Tomás’s wall…" */
  placeholder: string;
  /** Who will see it (`AudienceNote`). */
  audience: ReactNode;
  /** The passage the comment is about. */
  quote?: TextQuote | undefined;
  onCancel?: (() => void) | undefined;
  onPosted: (comment: { id: string; saving: boolean }) => void;
}) {
  const { actions, viewer, Avatar, Editor, hints } = useConversationSlots();
  const compact = isCompact(useThreadLook().density);
  const [sending] = useState(() => new SendAttempt(newCommentId));
  const draft = useCommentDraft("", async (markdown, reset) => {
    if (!viewer) {
      return null;
    }
    const pending = pendingComment({
      id: sending.id(markdown),
      conversation,
      author: viewer,
      markdown,
      now: Date.now(),
      quote,
    });
    onPosted({ id: pending.id, saving: true });
    reset("");
    const refused = await actions
      .comment({ comment: pending, into: comments, position: "before" })
      .catch(() => "Couldn’t post. Try again.");
    if (refused) {
      reset(pending.markdown);
      return refused;
    }
    sending.done();
    onPosted({ id: pending.id, saving: false });
    return null;
  });
  // Compact, the footer (who sees it, Post) waits until the editor is focused or holds a draft.
  return (
    <Stack
      gap={6}
      className={compact ? classes.compactComposer : undefined}
      data-drafted={draft.draft.trim() !== "" || undefined}
    >
      <Group gap={compact ? 8 : "sm"} wrap="nowrap" align="flex-start">
        {viewer && <Avatar person={viewer} size={compact ? 20 : 32} linked={false} />}
        <Box flex={1} miw={0}>
          <Editor
            key={draft.key}
            defaultValue={draft.initial}
            {...draft.editor}
            placeholder={placeholder}
            minHeight={compact ? COMPACT_COMPOSER_HEIGHT : COMPOSER_HEIGHT}
            autoFocus={quote !== undefined}
          />
        </Box>
      </Group>
      <Stack gap={8} className={classes.composerFooter}>
        <Group justify="space-between" wrap="nowrap">
          <Group gap={6} wrap="nowrap">
            {hints}
            {audience}
          </Group>
          <Group gap={6} wrap="nowrap">
            {onCancel && (
              <Button size="compact-sm" variant="subtle" color="gray" onClick={onCancel}>
                Cancel
              </Button>
            )}
            <UploadButton {...draft.button}>Post</UploadButton>
          </Group>
        </Group>
        <ControlNote size="xs">{draft.note}</ControlNote>
      </Stack>
    </Stack>
  );
}
