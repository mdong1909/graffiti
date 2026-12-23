import { ThreadLookProvider } from "@graffiti/client/conversations/look.ts";
import type { CommentMarker, ConversationDensity } from "@graffiti/client/conversations/look.ts";
import {
  useConversationSlots,
  useConversationViews,
} from "@graffiti/client/conversations/slots.ts";
import {
  privateAudience,
  closedLine,
  closedReason,
  composerShows,
} from "@graffiti/client/conversations/thread.ts";
import type {
  ConversationClosedReason,
  ConversationNouns,
} from "@graffiti/client/conversations/thread.ts";
import { Group, Stack, Text } from "@mantine/core";
import { ChatCircleIcon, ChatsCircleIcon, LockSimpleIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import type { ComponentType, ReactNode } from "react";
import { useListView, useLiveView } from "react-fate";
import type { ViewRef } from "react-fate";

import { EmptyNote } from "../EmptyNote.tsx";
import { AudienceNote } from "../markdown/AudienceNote.tsx";
import { CommentComposer } from "./CommentComposer.tsx";
import { CommentMarginText } from "./CommentMarginText.tsx";
import { CommentThread } from "./CommentThread.tsx";
import { ConversationSettings } from "./ConversationSettings.tsx";
import { ReportCommentModal } from "./ReportCommentModal.tsx";
import { SubjectAudience } from "./SubjectAudience.tsx";
import { useConversationPassages } from "./useConversationPassages.tsx";

const CLOSED_ICONS: Record<ConversationClosedReason, Icon> = {
  comment: ChatCircleIcon,
  commentAndReply: ChatsCircleIcon,
  locked: LockSimpleIcon,
};

/** Where a conversation sits: a section whose heading takes the settings gear, or a panel. */
export type ConversationFrame = ComponentType<{ settings: ReactNode; children: ReactNode }>;

/** With no frame, the gear sits at the end of its own row above the thread. */
function DefaultFrame({ settings, children }: { settings: ReactNode; children: ReactNode }) {
  return (
    <Stack gap="var(--graffiti-section-heading-gap)">
      {settings && <Group justify="flex-end">{settings}</Group>}
      {children}
    </Stack>
  );
}

/** What `ConversationThread` takes, and `ConversationPreview` besides its plain data. */
export interface ConversationThreadProps {
  conversation: ViewRef<"Conversation">;
  /** What it's called: "Tomás’s wall", "the Void apps sketch". */
  name: string;
  /** Who owns it, by first name, for the lines that say who chose; null when nobody one person does. */
  owner: string | null;
  /** The composer's placeholder: "Write on Tomás’s wall…". */
  placeholder: string;
  /**
   * Who reads it while it's open to everyone who sees its subject, where that isn't everyone
   * signed in: "Everyone on this thread". The composer says they can see what's written.
   */
  audience?: string | undefined;
  nouns: ConversationNouns;
  /** The faces of `nouns.owners`, drawn beside who can see a comment while only chosen people can. */
  ownerFaces?: ReactNode | undefined;
  settingsLabel?: string | undefined;
  frame?: ConversationFrame | undefined;
  /**
   * `compact` inside a card, such as a request's discussion; `margin` beside the passage it's
   * about, in a `CommentMargin`; `comfortable` by default.
   */
  density?: ConversationDensity | undefined;
  /** What the app shows beside a comment's byline, from its own data: "Voted Landlock". */
  marker?: CommentMarker | undefined;
  /**
   * The text the conversation is about, such as a proposal's Markdown. Comments about a passage
   * of it are drawn beside the passage, in the margin of a `CommentMargin` around the thread or
   * folded under its paragraph, and selecting words in it offers Comment to anyone who can.
   */
  about?: ReactNode | undefined;
  /**
   * Which comments come first: the newest, by default, or the oldest, so a short exchange reads
   * in the order it was said, as a proposal's replies do.
   */
  order?: "newest" | "oldest" | undefined;
}

/**
 * One conversation: the composer, or a line saying why the viewer can't comment, then comments,
 * newest first unless `order` says otherwise, each with reactions and its thread of replies, followed live. Its owner gets the
 * settings menu, which the `frame` places (a section's heading). Given `about`, its text comes
 * first, with the comments about its passages beside them. A conversation the viewer can't see
 * never reaches here: its read is missing.
 */
export function ConversationThread({
  conversation: ref,
  name,
  owner,
  placeholder,
  audience,
  nouns,
  ownerFaces,
  settingsLabel = "Comment settings",
  frame: Frame = DefaultFrame,
  density = "comfortable",
  marker,
  about,
  order = "newest",
}: ConversationThreadProps) {
  const slots = useConversationSlots();
  const { actions, ChoosePeople } = slots;
  const { CommentListView, ConversationView } = useConversationViews();
  const conversation = useLiveView(ConversationView, ref);
  const [comments = []] = useListView(CommentListView, conversation.comments);
  const chosen = useMemo(
    () => conversation.chosen.items.map(({ node }) => node),
    [conversation.chosen],
  );
  const [reporting, setReporting] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  // The comment the viewer just wrote, highlighted so it reads as theirs, and whether it's still
  // being saved.
  const [posted, setPosted] = useState<{ id: string; saving: boolean } | null>(null);
  const closed = closedReason(conversation);
  // The owner reads their own conversation's lines in the second person. A conversation with no
  // one owner (a team page's, owned by its leads) keeps speaking of "the owner".
  const you = conversation.canConfigure && owner !== null;

  const settings = conversation.canConfigure ? (
    <ConversationSettings
      conversation={{ ...conversation, chosen }}
      label={settingsLabel}
      nouns={nouns}
      onChoosePeople={() => setChoosing(true)}
    />
  ) : null;

  const look = useMemo(() => ({ density, marker }), [density, marker]);
  const margin = density === "margin";
  // Comments about a passage sit beside it; the rest are about the whole subject.
  const passages = useConversationPassages(about === undefined ? null : ref, {
    placeholder: "Comment on this passage…",
    marker,
  });
  // The comments come newest first.
  const newest = comments.filter(({ node }) => !passages.placed.has(String(node.id)));
  const whole = order === "oldest" ? newest.toReversed() : newest;

  return (
    <ThreadLookProvider value={look}>
      <Frame settings={settings}>
        {about !== undefined && (
          <CommentMarginText
            passages={passages.passages}
            selectionActions={passages.action ? [passages.action] : []}
          >
            {about}
          </CommentMarginText>
        )}
        {passages.dialogs}
        {composerShows({
          density,
          canComment: conversation.canComment,
          comments: comments.length,
        }) && (
          <CommentComposer
            conversation={conversation.id}
            comments={conversation.comments}
            placeholder={placeholder}
            audience={
              conversation.visibility === "chosen" ? (
                <AudienceNote
                  audience="group"
                  line={privateAudience(
                    nouns.owners ?? (you ? "you" : owner),
                    conversation.chosenCount,
                  )}
                  faces={ownerFaces}
                />
              ) : (
                <SubjectAudience label={audience} />
              )
            }
            onPosted={setPosted}
          />
        )}
        {closed && (
          <ClosedLine icon={CLOSED_ICONS[closed]}>{closedLine(closed, owner, you)}</ClosedLine>
        )}
        {comments.length === 0 && !conversation.canComment && !margin && (
          <EmptyNote icon={ChatCircleIcon} flush>
            No comments yet.
          </EmptyNote>
        )}
        <Stack gap={0}>
          {whole.map(({ node }, index) => (
            <CommentThread
              key={node.id}
              comment={node}
              previous={whole[index - 1]?.node ?? null}
              canReply={conversation.canReply}
              isOwner={conversation.canConfigure}
              onReport={setReporting}
              justPosted={posted?.id === node.id}
              saving={posted?.id === node.id && posted.saving}
            />
          ))}
        </Stack>
        <ReportCommentModal
          opened={reporting !== null}
          onClose={() => setReporting(null)}
          onReport={async (reason) => (reporting ? actions.report(reporting, reason) : null)}
        />
        {ChoosePeople && conversation.canConfigure && (
          <ChoosePeople
            conversation={{ id: conversation.id, chosen }}
            name={name}
            opened={choosing}
            onClose={() => setChoosing(false)}
          />
        )}
      </Frame>
    </ThreadLookProvider>
  );
}

/**
 * What stands where the composer would be for someone who can't comment: one dimmed line with an
 * icon, like the composer's own audience note, so a closed thread reads as decided, not broken.
 */
function ClosedLine({ icon: LineIcon, children }: { icon: Icon; children: ReactNode }) {
  return (
    <Group gap={6} wrap="nowrap" c="dimmed" py={4}>
      <LineIcon size={14} aria-hidden style={{ flexShrink: 0 }} />
      <Text fz="sm" c="dimmed">
        {children}
      </Text>
    </Group>
  );
}
