import { useConversationSlots } from "@graffiti/client/conversations/slots.ts";
import type { CommentPerson } from "@graffiti/client/conversations/slots.ts";
import { Group, Text, UnstyledButton } from "@mantine/core";
import {
  CaretDownIcon,
  ChatCircleIcon,
  HourglassMediumIcon,
  NotePencilIcon,
  PaperPlaneTiltIcon,
  PencilSimpleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import type { Action } from "../actions.ts";
import { SHARED_CONCEPTS } from "../concepts.ts";
import { ContextMenu } from "../ContextMenu.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { Mark } from "../Mark.tsx";
import { permalinkMenu, PermalinkTime } from "../permalink.ts";
import type { Permalink } from "../permalink.ts";
import { RelativeTime } from "../RelativeTime.tsx";
import { TimePlace } from "../timePlace.ts";

import classes from "./ProposalCard.module.css";

/** What the person a proposal waits on can do with it. */
export interface ProposalDecision {
  /** Sends it to the agent as written. */
  onSend: () => void;
  /** Opens it in their composer to change before sending. */
  onEdit: () => void;
  onDecline: () => void;
  /** Which of the three is on its way. */
  pending?: "send" | "edit" | "decline" | undefined;
}

/**
 * A message proposed to someone, waiting for their decision, with the conversation about it:
 * a header on the proposal's tint saying who proposed it to whom and when, with its note and
 * reply counts, which folds it to one line and opens it again. Open, `children` is its
 * conversation, a `ConversationThread` about its text (`about`), so notes sit beside the words
 * they're about and replies follow. The person it waits on gets Send, Edit then send, and
 * Decline (`decision`); everyone else reads who it waits on. Inside a `ConversationsProvider`,
 * whose `Avatar` draws its author.
 */
export function ProposalCard({
  author,
  yours = false,
  recipient,
  at,
  text,
  notes = 0,
  replies = 0,
  defaultOpened = false,
  decision,
  permalink,
  menu,
  children,
}: {
  author: CommentPerson;
  /** The viewer proposed it, so the header says “You”. */
  yours?: boolean | undefined;
  /** Who it waits on, by first name. */
  recipient: string;
  /** When it was proposed, in milliseconds since the epoch. */
  at: number;
  /** What it says, shown on one line while it's folded. */
  text: string;
  /** How many notes are on passages of its text. */
  notes?: number | undefined;
  /** How many replies it has. */
  replies?: number | undefined;
  defaultOpened?: boolean | undefined;
  /** For the person it waits on; left out for everyone else. */
  decision?: ProposalDecision | undefined;
  /**
   * Its link, from `usePermalink`: the card carries the id, lights up when the address names it,
   * has Copy link in its right-click menu, and its time links to it.
   */
  permalink?: Permalink | null | undefined;
  /** Its right-click menu's own items, after Copy link. */
  menu?: (() => ReadonlyArray<Action>) | undefined;
  /** Its conversation, drawn while it's open. */
  children: ReactNode;
}) {
  const { Avatar } = useConversationSlots();
  const [opened, setOpened] = useState(defaultOpened);
  const lit = permalink?.target;
  const from = yours ? "You" : (author.name.split(" ")[0] ?? author.name);
  const label = `${from} proposed to ${recipient}`;
  return (
    <ContextMenu actions={permalinkMenu(permalink, menu)} label={label}>
      <section
        aria-label={label}
        id={lit?.id}
        ref={lit?.ref}
        className={lit ? `${classes.card} ${lit.className}` : classes.card}
        data-permalink-target={lit?.["data-permalink-target"]}
      >
        <UnstyledButton
          className={classes.head}
          onClick={() => setOpened((before) => !before)}
          aria-expanded={opened}
        >
          <Mark
            color={SHARED_CONCEPTS.proposedMessage.color}
            icon={SHARED_CONCEPTS.proposedMessage.icon}
            size="xs"
          />
          <Avatar person={author} size={20} linked={false} />
          <Text size="sm" fw={600} truncate className={classes.title}>
            {label}
          </Text>
          <Text size="xs" c="dimmed" className={classes.time}>
            <PermalinkTime value={permalink?.href}>
              <TimePlace value="conversation">
                <RelativeTime at={at} verb="Proposed" />
              </TimePlace>
            </PermalinkTime>
          </Text>
          <span className={classes.counts}>
            {notes > 0 && (
              <span className={classes.count} aria-label={`${String(notes)} notes`}>
                <NotePencilIcon size={14} aria-hidden />
                {notes}
              </span>
            )}
            {replies > 0 && (
              <span className={classes.count} aria-label={`${String(replies)} replies`}>
                <ChatCircleIcon size={14} aria-hidden />
                {replies}
              </span>
            )}
            <CaretDownIcon size={14} className={classes.caret} data-open={opened || undefined} />
          </span>
        </UnstyledButton>
        <div className={classes.body}>
          {opened ? (
            children
          ) : (
            <Text size="sm" lineClamp={1}>
              {text}
            </Text>
          )}
          {decision ? (
            <Group gap="xs">
              <LoadingButton
                size="compact-sm"
                leftSection={<PaperPlaneTiltIcon size={14} />}
                loading={decision.pending === "send"}
                loadingLabel="Sending…"
                disabled={decision.pending !== undefined && decision.pending !== "send"}
                onClick={decision.onSend}
              >
                Send
              </LoadingButton>
              <LoadingButton
                size="compact-sm"
                variant="default"
                leftSection={<PencilSimpleIcon size={14} />}
                loading={decision.pending === "edit"}
                loadingLabel="Sending…"
                disabled={decision.pending !== undefined && decision.pending !== "edit"}
                onClick={decision.onEdit}
              >
                Edit then send
              </LoadingButton>
              <LoadingButton
                size="compact-sm"
                variant="subtle"
                color="gray"
                leftSection={<XIcon size={14} />}
                loading={decision.pending === "decline"}
                loadingLabel="Declining…"
                disabled={decision.pending !== undefined && decision.pending !== "decline"}
                onClick={decision.onDecline}
              >
                Decline
              </LoadingButton>
            </Group>
          ) : (
            <Group gap={6} wrap="nowrap" c="dimmed">
              <HourglassMediumIcon size={14} aria-hidden />
              <Text size="xs" c="dimmed">
                Waiting for {recipient} to send, edit or decline it.
              </Text>
            </Group>
          )}
        </div>
      </section>
    </ContextMenu>
  );
}
