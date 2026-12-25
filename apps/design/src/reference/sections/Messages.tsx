import { AttachmentChip } from "@graffiti/ui/AttachmentChip";
import { Badge } from "@graffiti/ui/Badge";
import { ClockTime } from "@graffiti/ui/ClockTime";
import { ConversationBars } from "@graffiti/ui/ConversationBars";
import { Mark } from "@graffiti/ui/Mark";
import { MessageBubble } from "@graffiti/ui/MessageBubble";
import { MessageEventLine } from "@graffiti/ui/MessageEventLine";
import { MessageNote } from "@graffiti/ui/MessageNote";
import { MessageRow } from "@graffiti/ui/MessageRow";
import { MessageStack } from "@graffiti/ui/MessageStack";
import { usePermalink } from "@graffiti/ui/permalink";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { simpleIcon } from "@graffiti/ui/simpleIcon";
import { StatusDot } from "@graffiti/ui/StatusDot";
import { StreamCaret } from "@graffiti/ui/StreamCaret";
import { ActionIcon, Avatar, Button, Stack, Text, Tooltip } from "@mantine/core";
import {
  ArrowCounterClockwiseIcon,
  ChatTextIcon,
  ClockCounterClockwiseIcon,
  ClockIcon,
  GitForkIcon,
  ImageIcon,
  OpenAiLogoIcon,
  TreeStructureIcon,
} from "@phosphor-icons/react";
import { siClaude } from "simple-icons";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const ClaudeIcon = simpleIcon(siClaude);

/** When the demo's first chat message was sent. */
const SENT = Date.UTC(2026, 11, 1, 15, 14);

/** An agent's mark: its tool color's tint behind its icon, never a brand logo in full color. */
function ClaudeMark() {
  return <Mark color="orange" icon={ClaudeIcon} />;
}

function CodexMark() {
  return <Mark color="gray" icon={OpenAiLogoIcon} />;
}

function YouMark() {
  return <Avatar size={28} radius="md" color="initials" name="Sam Rivera" />;
}

/** Rewind, fork, and undo, shown on hover at the end of the reader's own message. */
function TurnActions() {
  return (
    <>
      <Tooltip label="Rewind to here">
        <ActionIcon size="sm" variant="subtle" color="gray" aria-label="Rewind to here">
          <ClockCounterClockwiseIcon size={14} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label="Fork from here">
        <ActionIcon size="sm" variant="subtle" color="gray" aria-label="Fork from here">
          <GitForkIcon size={14} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label="Undo this turn’s changes">
        <ActionIcon size="sm" variant="subtle" color="gray" aria-label="Undo this turn’s changes">
          <ArrowCounterClockwiseIcon size={14} />
        </ActionIcon>
      </Tooltip>
    </>
  );
}

/** A message with a permalink: its id, Copy link in its right-click menu, and its time links to it. */
function LinkedMessage() {
  const link = usePermalink("message-demo");
  return (
    <MessageRow
      author="Claude"
      mark={<ClaudeMark />}
      meta={<RelativeTime at={Date.UTC(2026, 11, 1, 10, 44)} />}
      permalink={link}
    >
      <p>Each part now retries three times with backoff before the upload fails.</p>
    </MessageRow>
  );
}

export function Messages() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Messages"
        description="A conversation with people or agents: every message names its author, in one column at one width, with no bubbles."
      />

      <Entry
        name="MessageRow"
        from="@graffiti/ui/MessageRow"
        purpose="One message: the author’s mark in a gutter, their name, the time, a state badge, and actions on hover, over the body. Your own messages get a quiet wash. size={28} is an agent’s transcript; size={36} is people chatting, with follow-on messages continued under the first."
      >
        <Variant label="Your message, with rewind, fork, and undo on hover">
          <MessageRow
            self
            author="Sam Rivera"
            mark={<YouMark />}
            meta="10:41"
            actions={<TurnActions />}
          >
            <p>
              Uploads fail outright when R2 returns a 503 partway through. Retry each part with
              backoff, keep the parts already sent, and add tests.
            </p>
            <div>
              <AttachmentChip icon={ImageIcon} name="r2-503-trace.png" meta="84 KB" />
            </div>
          </MessageRow>
        </Variant>
        <Variant label="Linked: right-click for Copy link, or click the time; opening its link scrolls to it and lights it">
          <LinkedMessage />
        </Variant>
        <Variant label="Streaming">
          <MessageRow author="Claude" mark={<ClaudeMark />} meta="now">
            <p>
              The retry wraps each part upload
              <StreamCaret />
            </p>
          </MessageRow>
        </Variant>
        <Variant label="Stopped partway">
          <MessageRow
            author="Claude"
            mark={<ClaudeMark />}
            meta="10:52"
            state={<Badge>Stopped</Badge>}
          >
            <p>I’ll start by reading the multipart client, then</p>
          </MessageRow>
        </Variant>
        <Variant label="Replaced by a rewind">
          <MessageRow
            replaced
            author="Codex"
            mark={<CodexMark />}
            meta="10:31"
            state={<Badge icon={<ClockCounterClockwiseIcon size={10} />}>Rewound</Badge>}
          >
            <p>Changed the backoff to a fixed two seconds.</p>
          </MessageRow>
        </Variant>
        <Variant label="Queued while the host is away">
          <MessageRow
            self
            author="Sam Rivera"
            mark={<YouMark />}
            meta="10:58"
            state={
              <Badge tone="warning" icon={<ClockIcon size={10} />}>
                Sends when mac-mini is back
              </Badge>
            }
          >
            <p>Also cover the multipart abort path.</p>
          </MessageRow>
        </Variant>
        <Variant label="Failed to send">
          <MessageRow
            self
            author="Sam Rivera"
            mark={<YouMark />}
            meta="10:59"
            state={<Badge tone="danger">Not sent</Badge>}
            actions={
              <Button size="compact-xs" variant="default">
                Retry
              </Button>
            }
          >
            <p>Run the integration tests again.</p>
          </MessageRow>
        </Variant>
        <Variant label="From another thread, with a code comment">
          <MessageRow
            self
            author="Coordinator"
            mark={
              <Mark color="indigo">
                <TreeStructureIcon size={16} />
              </Mark>
            }
            meta="from Migrate billing jobs at 11:02"
          >
            <p>Keep the old cron running as a fallback.</p>
            <div>
              <AttachmentChip
                icon={ChatTextIcon}
                name="jobs/cron.ts:14"
                mono
                meta="“leave this until March”"
              />
            </div>
          </MessageRow>
        </Variant>
        <Variant label="Proposed: waiting on the owner, then sent with a MessageNote">
          <div>
            <MessageRow
              self
              author="Sam Rivera"
              mark={<YouMark />}
              meta="11:05"
              state={<Badge tone="warning">Proposed, waiting on Alex</Badge>}
            >
              <p>Hold at 5% until the SJC error rate is back under 0.1%.</p>
            </MessageRow>
            <MessageRow
              self
              author="Sam Rivera"
              mark={<YouMark />}
              meta="11:08"
              state={
                <MessageNote
                  mark={<Avatar size={14} radius="sm" color="initials" name="Priya Shah" />}
                >
                  Proposed by Priya
                </MessageNote>
              }
            >
              <p>
                Back off longer in SJC and AMS, where the 503s cluster, and cap retries per upload
                rather than per part.
              </p>
            </MessageRow>
          </div>
        </Variant>
        <Variant label="size={36}: people chatting, the second message continued">
          <div>
            <MessageRow
              size={36}
              author="Sam Rivera"
              mark={<Avatar size={36} color="initials" name="Sam Rivera" />}
              meta={<ClockTime at={SENT} timeOnly verb="Sent" />}
            >
              <p>Is anyone else seeing 503s from R2 in staging?</p>
            </MessageRow>
            <MessageRow
              size={36}
              continued
              mark={<ClockTime at={SENT + 60_000} timeOnly verb="Sent" />}
            >
              <p>Only on multipart uploads, it seems.</p>
            </MessageRow>
          </div>
        </Variant>
      </Entry>

      <Entry
        name="MessageBubble"
        from="@graffiti/ui/MessageBubble"
        purpose="What a person said in a long conversation with an agent. Your own is at the right, and anyone else’s at the left with their face, level with their name. The agent’s words between them are MessageRows, at the full width."
      >
        <Variant label="someone else’s, sent by the person whose agent it is">
          <MessageBubble
            own={false}
            author="Priya Shah"
            mark={<Avatar size={28} radius="md" color="initials" name="Priya Shah" />}
            time={<ClockTime at={SENT} timeOnly />}
            note="Sent by you"
            words={<p>Does it retry when the bucket is in another region?</p>}
          />
        </Variant>
        <Variant label="yours, with a file, and rewind, fork, and undo on hover">
          <MessageBubble
            own
            author="You"
            time={<ClockTime at={SENT} timeOnly />}
            actions={<TurnActions />}
            words={<p>Good point. Check it, and add a test for one that is.</p>}
          >
            <AttachmentChip icon={ImageIcon} name="r2-503-trace.png" meta="84 KB" />
          </MessageBubble>
        </Variant>
        <Variant label="yours, not sent yet">
          <MessageBubble
            own
            waits
            author="You"
            time={<ClockTime at={SENT} timeOnly />}
            state={
              <Badge tone="neutral" icon={<ClockIcon size={11} />}>
                Sends when the agent starts
              </Badge>
            }
            words={<p>Then write it up for the release notes.</p>}
          />
        </Variant>
      </Entry>

      <Entry
        name="ConversationBars"
        from="@graffiti/ui/ConversationBars"
        purpose="A bar for each message people sent in a long conversation, in the empty space at its left: where the reader is, and a way to any of them. Point at one, or press the arrow keys, for its start and what came of it. About 25 show at once, around the one being read, and the rest scroll."
      >
        <Variant label="twelve messages, reading the ninth">
          <div style={{ position: "relative", height: 320 }}>
            <ConversationBars
              label="Messages in this demo"
              current="demo-8"
              bars={Array.from({ length: 12 }, (_, at) => ({
                id: `demo-${at}`,
                href: "#message-demo",
                label: `Message ${at + 1}`,
              }))}
              card={(id) => (
                <Text size="sm" fw={600}>
                  Does it retry when the bucket is in another region? ({Number(id.slice(5)) + 1} of
                  12)
                </Text>
              )}
            />
          </div>
        </Variant>
      </Entry>

      <Entry
        name="MessageStack"
        from="@graffiti/ui/MessageStack"
        purpose="A thread’s messages, one under another. A continued one sits close to the message it carries on from, so they read as one block, and everything else is set apart."
      >
        <Variant label="two comments a minute apart, then someone else’s">
          <MessageStack>
            <MessageRow
              size={36}
              author="Sam Rivera"
              mark={<Avatar size={36} color="initials" name="Sam Rivera" />}
              meta={<RelativeTime at={SENT} />}
            >
              <p>The check gets a 200 from the cache while the origin is down.</p>
            </MessageRow>
            <MessageRow
              size={36}
              continued
              mark={<ClockTime at={SENT + 60_000} timeOnly verb="Commented" />}
            >
              <p>Turning the cache off for that path fixes it.</p>
            </MessageRow>
            <MessageRow
              size={36}
              author="Ada Park"
              mark={<Avatar size={36} color="initials" name="Ada Park" />}
              meta={<RelativeTime at={SENT + 120_000} />}
            >
              <p>Thanks. I’ll review it this afternoon.</p>
            </MessageRow>
          </MessageStack>
        </Variant>
      </Entry>

      <Entry
        name="MessageEventLine"
        from="@graffiti/ui/MessageEventLine"
        purpose="What happened between two messages, on one line: its mark in their gutter, its sentence where their text starts. The message after it names its author again, even when they wrote the one before."
      >
        <Variant label="a status change between one person’s two comments">
          <MessageStack>
            <MessageRow
              size={36}
              author="Sam Rivera"
              mark={<Avatar size={36} color="initials" name="Sam Rivera" />}
              meta={<RelativeTime at={SENT} />}
            >
              <p>The retry is in staging, and the 503s are gone.</p>
            </MessageRow>
            <MessageEventLine size={36} mark={<StatusDot color="green" size={8} />}>
              Sam Rivera marked this Done <RelativeTime at={SENT + 60_000} sentence />
            </MessageEventLine>
            <MessageRow
              size={36}
              author="Sam Rivera"
              mark={<Avatar size={36} color="initials" name="Sam Rivera" />}
              meta={<RelativeTime at={SENT + 120_000} />}
            >
              <p>I’ll watch it over the weekend.</p>
            </MessageRow>
          </MessageStack>
        </Variant>
      </Entry>

      <Entry
        name="AttachmentChip"
        from="@graffiti/ui/AttachmentChip"
        purpose="Something attached to a message or waiting in a composer: a thumb with its kind’s icon, the name (monospace for a path), its size or kind, and Remove while it can still be taken off."
      >
        <Variant label="a file, and a comment on lines, removable">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            <AttachmentChip
              icon={ImageIcon}
              name="r2-503-trace.png"
              meta="84 KB"
              onRemove={() => {}}
            />
            <AttachmentChip
              icon={ChatTextIcon}
              name="src/upload.ts:42–58"
              mono
              meta="comment"
              onRemove={() => {}}
            />
          </div>
        </Variant>
        <Variant label="a name alone, as a chat message lists its files">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            <AttachmentChip icon={ImageIcon} name="image.png" />
          </div>
        </Variant>
      </Entry>

      <Entry
        name="StreamCaret"
        from="@graffiti/ui/StreamCaret"
        purpose="A blinking block after the last word of text still arriving. It holds still under reduced motion."
      >
        <Text size="sm">
          Integration tests are running
          <StreamCaret />
        </Text>
      </Entry>
    </Stack>
  );
}
