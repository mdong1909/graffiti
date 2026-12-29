import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { ReactionGroup } from "@graffiti/shared/reactions.ts";
import { ActionIcon, Button, Group, Text, Textarea, UnstyledButton } from "@mantine/core";
import { ChatCircleIcon, PaperPlaneRightIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import type { KeyboardEvent, RefObject } from "react";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { ConfirmModal } from "../ConfirmModal.tsx";
import { ControlNote } from "../ControlNote.tsx";
import { SharedNote } from "../issues/SharedNote.tsx";
import { ReactionAddButton } from "../ReactionAddButton.tsx";
import { ReactionChips } from "../ReactionChips.tsx";
import { RelativeTime } from "../RelativeTime.tsx";
import { VendorByline } from "../vendors/VendorNames.tsx";
import { ALBUM_SIZE, Picture } from "./PostPicture.tsx";
import type { PostPicture } from "./PostPicture.tsx";

import classes from "./PostTalk.module.css";

export type PostComment = {
  id: string;
  authorName: string;
  /** Who they work for, when it isn't the estate. */
  authorVendor?: string | null | undefined;
  authorPicture?: string | undefined;
  /** Empty for one that is only pictures. */
  text: string;
  /** The photos that came with it, of which `ALBUM_SIZE` show until the rest are asked for. */
  pictures?: ReadonlyArray<PostPicture> | undefined;
  at: number;
  canDelete: boolean;
  reactions: ReadonlyArray<ReactionGroup>;
};

type PostTalkProps = {
  viewer: {
    /** The viewer's in the reactions. */
    username: string;
    name: string;
    picture?: string | undefined;
  };
  reactions: ReadonlyArray<ReactionGroup>;
  /** What can be reacted with. */
  emoji: ReadonlyArray<string>;
  /**
   * Adds the viewer's reaction, or takes it back. Resolves to why it didn't work, as each of these does. Left out for
   * someone who may not react.
   */
  onReact?: ((emoji: string) => Promise<PendingActionOutcome>) | undefined;
  /** The earliest first. */
  comments: ReadonlyArray<PostComment>;
  /** As `onReact`, for one of the comments. */
  onReactToComment: (id: string, emoji: string) => Promise<PendingActionOutcome>;
  /** What's typed so far. It belongs to the page, since a long list forgets a row that's far away. */
  draft: string;
  onDraftChange: (draft: string) => void;
  /** Left out for someone who may only read. */
  onComment?: ((text: string) => Promise<PendingActionOutcome>) | undefined;
  onDeleteComment: (id: string) => Promise<PendingActionOutcome>;
  maxLength: number;
  /** The vendors whose people read what is written here. */
  sharedWith?: ReadonlyArray<string> | undefined;
  /** The viewer is from one of them. */
  isForVendor?: boolean;
};

const SHOWN_COMMENTS = 2;

/** What people made of a post: their reactions, then the last comments in bubbles, with a box to add one. */
export function PostTalk({
  viewer,
  reactions,
  emoji,
  onReact,
  comments,
  onReactToComment,
  draft,
  onDraftChange,
  onComment,
  onDeleteComment,
  maxLength,
  sharedWith,
  isForVendor = false,
}: PostTalkProps) {
  const [isWriting, setIsWriting] = useState(false);
  const [showsAll, setShowsAll] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const hidden = showsAll ? 0 : Math.max(0, comments.length - SHOWN_COMMENTS);
  const showsBox = onComment !== undefined && (comments.length > 0 || isWriting || draft !== "");

  if (!onReact && !onComment && comments.length === 0) {
    return null;
  }

  return (
    <div className={classes.talk}>
      <div className={classes.actions}>
        {onReact && (
          <Reactions
            groups={reactions}
            viewer={viewer.username}
            emoji={emoji}
            onReact={onReact}
            size="sm"
          />
        )}
        {onComment && (
          <Button
            variant="subtle"
            color="gray"
            size="compact-sm"
            leftSection={<ChatCircleIcon size={16} />}
            aria-label="Comment"
            onClick={() => {
              setIsWriting(true);
              input.current?.focus();
            }}
          >
            {comments.length > 0 ? comments.length : "Comment"}
          </Button>
        )}
      </div>

      {(comments.length > 0 || showsBox) && (
        <div className={classes.comments}>
          {hidden > 0 && (
            <UnstyledButton className={classes.showAll} onClick={() => setShowsAll(true)}>
              {hidden === 1 ? "View 1 earlier comment" : `View ${hidden} earlier comments`}
            </UnstyledButton>
          )}
          {comments.slice(hidden).map((comment) => (
            <CommentBubble
              key={comment.id}
              comment={comment}
              viewer={viewer.username}
              emoji={emoji}
              onReact={async (picked) => await onReactToComment(comment.id, picked)}
              onDelete={() => setDeletingId(comment.id)}
            />
          ))}
          {showsBox && (
            <CommentBox
              viewer={viewer}
              inputRef={input}
              startsFocused={isWriting}
              draft={draft}
              onDraftChange={onDraftChange}
              maxLength={maxLength}
              sharedWith={sharedWith}
              isForVendor={isForVendor}
              onSend={onComment}
            />
          )}
        </div>
      )}

      <ConfirmModal
        opened={deletingId !== null}
        onClose={() => setDeletingId(null)}
        title="Delete this comment?"
        action="Delete"
        loadingLabel="Deleting…"
        onConfirm={async () => (deletingId === null ? null : await onDeleteComment(deletingId))}
      >
        Nobody will see it here any more.
      </ConfirmModal>
    </div>
  );
}

type ReactionsProps = {
  groups: ReadonlyArray<ReactionGroup>;
  /** The viewer's username. */
  viewer: string;
  emoji: ReadonlyArray<string>;
  onReact: (emoji: string) => Promise<PendingActionOutcome>;
  size: "xs" | "sm";
};

function Reactions({ groups, viewer, emoji, onReact, size }: ReactionsProps) {
  const reacting = usePendingAction(onReact, { repeat: "overlap" });

  return (
    <ReactionChips
      groups={groups}
      viewer={viewer}
      size={size}
      variant="pill"
      always
      error={reacting.error}
      onToggle={reacting.run}
      add={() => (
        <ReactionAddButton size={size} always onPick={reacting.run}>
          {({ pick }) => (
            <Group gap={2}>
              {emoji.map((each) => (
                <ActionIcon
                  key={each}
                  variant="subtle"
                  color="gray"
                  size="lg"
                  fz="lg"
                  aria-label={`React with ${each}`}
                  onClick={() => pick(each)}
                >
                  {each}
                </ActionIcon>
              ))}
            </Group>
          )}
        </ReactionAddButton>
      )}
    />
  );
}

type CommentBubbleProps = Pick<ReactionsProps, "viewer" | "emoji" | "onReact"> & {
  comment: PostComment;
  onDelete: () => void;
};

function CommentBubble({ comment, viewer, emoji, onReact, onDelete }: CommentBubbleProps) {
  const {
    authorName,
    authorVendor,
    authorPicture,
    text,
    pictures = [],
    at,
    canDelete,
    reactions,
  } = comment;

  return (
    <div className={classes.comment}>
      <AccountAvatar name={authorName} src={authorPicture} size={32} />
      <div className={classes.said}>
        <div className={classes.bubble}>
          <Text size="xs" fw={600}>
            {authorName}
            {authorVendor && (
              <Text span inherit fw={400} c="dimmed">
                {" "}
                <VendorByline name={authorVendor} />
              </Text>
            )}
          </Text>
          {text !== "" && (
            <Text size="sm" className={classes.words}>
              {text}
            </Text>
          )}
        </div>
        {pictures.length > 0 && <CommentPictures pictures={pictures} />}
        <Text component="div" size="xs" c="dimmed" className={classes.under}>
          <RelativeTime at={at} />
          {canDelete && (
            <UnstyledButton className={classes.delete} onClick={onDelete}>
              Delete
            </UnstyledButton>
          )}
          <Reactions groups={reactions} viewer={viewer} emoji={emoji} onReact={onReact} size="xs" />
        </Text>
      </div>
    </div>
  );
}

type CommentBoxProps = {
  viewer: PostTalkProps["viewer"];
  inputRef: RefObject<HTMLTextAreaElement | null>;
  /** Opened by pressing Comment, so typing can start at once. */
  startsFocused: boolean;
  draft: string;
  onDraftChange: (draft: string) => void;
  maxLength: number;
  sharedWith?: ReadonlyArray<string> | undefined;
  isForVendor: boolean;
  onSend: (text: string) => Promise<PendingActionOutcome>;
};

function CommentBox({
  viewer,
  inputRef,
  startsFocused,
  draft,
  onDraftChange,
  maxLength,
  sharedWith = [],
  isForVendor,
  onSend,
}: CommentBoxProps) {
  const sending = usePendingAction(async () => {
    const problem = await onSend(draft.trim());

    if (!problem) {
      onDraftChange("");
    }

    return problem;
  });
  const canSend = draft.trim() !== "" && !sending.pending;

  const sendOnEnter = (event: KeyboardEvent) => {
    // Enter also picks a word while someone types Chinese or Japanese.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) {
      return;
    }

    event.preventDefault();

    if (canSend) {
      sending.run();
    }
  };

  return (
    <form
      className={classes.comment}
      onSubmit={(event) => {
        event.preventDefault();

        if (canSend) {
          sending.run();
        }
      }}
    >
      <AccountAvatar name={viewer.name} src={viewer.picture} size={32} />
      <div className={classes.box}>
        <Textarea
          ref={inputRef}
          // oxlint-disable-next-line jsx-a11y/no-autofocus -- The person just pressed Comment.
          autoFocus={startsFocused}
          autosize
          minRows={1}
          maxRows={8}
          size="sm"
          aria-label="Write a comment"
          placeholder="Write a comment"
          maxLength={maxLength}
          readOnly={sending.pending}
          value={draft}
          onChange={(event) => onDraftChange(event.currentTarget.value)}
          onKeyDown={sendOnEnter}
          rightSection={
            draft.trim() !== "" && (
              <ActionIcon
                type="submit"
                variant="subtle"
                aria-label="Post comment"
                loading={sending.pending}
              >
                <PaperPlaneRightIcon size={18} />
              </ActionIcon>
            )
          }
        />
        <SharedNote names={sharedWith} isForVendor={isForVendor} />
        <ControlNote size="xs">{sending.error}</ControlNote>
      </div>
    </form>
  );
}

/** The first few, until the last of those is pressed for the rest. */
function CommentPictures({ pictures }: { pictures: ReadonlyArray<PostPicture> }) {
  const [isAll, setIsAll] = useState(false);
  const shown = isAll ? pictures : pictures.slice(0, ALBUM_SIZE);
  const more = pictures.length - shown.length;

  return (
    <div className={classes.pictures}>
      {shown.map((picture, index) =>
        more > 0 && index === shown.length - 1 ? (
          <Picture
            key={picture.id}
            {...picture}
            more={more}
            action={`Show all ${pictures.length} photos`}
            onOpen={() => setIsAll(true)}
          />
        ) : (
          <Picture key={picture.id} {...picture} />
        ),
      )}
    </div>
  );
}
