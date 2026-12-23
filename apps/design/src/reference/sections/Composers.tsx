import type { IslandPicker, PickerItem } from "@graffiti/client/markdown/islandPicker.ts";
import { ACCENT_CLASS, accentStyle } from "@graffiti/shared/theme/color.ts";
import { AttachmentChip } from "@graffiti/ui/AttachmentChip";
import { ComposerChip } from "@graffiti/ui/ComposerChip";
import { ComposerLine } from "@graffiti/ui/ComposerLine";
import { ComposerViewOnly } from "@graffiti/ui/ComposerViewOnly";
import { DiffSize } from "@graffiti/ui/DiffSize";
import { Composer } from "@graffiti/ui/markdown/Composer";
import type { ComposerHandle } from "@graffiti/ui/markdown/Composer";
import { Notice } from "@graffiti/ui/Notice";
import { simpleIcon } from "@graffiti/ui/simpleIcon";
import { UsageMeter } from "@graffiti/ui/UsageMeter";
import { ActionIcon, Button, Group, Menu, Stack, Text, Tooltip } from "@mantine/core";
import {
  ArrowClockwiseIcon,
  ChatCircleDotsIcon,
  ChatTeardropDotsIcon,
  ChatTextIcon,
  CloudSlashIcon,
  FlagIcon,
  GitDiffIcon,
  LightningIcon,
  PaperclipIcon,
  TargetIcon,
  TerminalIcon,
  ImageIcon,
  PlugsIcon,
  PlusIcon,
  ShieldCheckIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { siClaude } from "simple-icons";

import { PreviewFace } from "../../app/client/home/preview/PreviewFace.tsx";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const ClaudeIcon = simpleIcon(siClaude);
const CLAUDE_MARK = <ClaudeIcon size={14} color="var(--mantine-color-orange-6)" />;

function AddButton() {
  return (
    <Tooltip label="Attach, commands, and files">
      <ActionIcon variant="subtle" color="gray" aria-label="Add">
        <PlusIcon size={16} />
      </ActionIcon>
    </Tooltip>
  );
}

function Meter() {
  return (
    <UsageMeter
      windows={[
        { name: "5-hour window", detail: "resets at 3:40 PM", value: 64 },
        { name: "Weekly", detail: "resets Monday", value: 38 },
        { name: "Context window", detail: "this thread", value: 42 },
      ]}
      note="Claude Max on sam@example.com"
    />
  );
}

const SETTINGS = (
  <>
    <ComposerChip
      icon={CLAUDE_MARK}
      caret
      tip="Harness proxy for sam@example.com, through Cloudflare AI Gateway"
    >
      sam@{" "}
      <Text span inherit c="dimmed">
        Opus 5.5, high
      </Text>
    </ComposerChip>
    <ComposerChip icon={<ShieldCheckIcon size={14} />} caret>
      Asks before edits
    </ComposerChip>
    <ComposerChip icon={<PlugsIcon size={14} />}>3 MCP</ComposerChip>
  </>
);

const FOLDED = (
  <ComposerChip icon={CLAUDE_MARK} caret>
    Opus 5.5, asks
  </ComposerChip>
);

/** A composer as the demo drives it: Send starts a turn, Stop ends it. */
function DemoComposer({
  start = "",
  startBusy = false,
  top,
  disabled,
  note,
}: {
  start?: string;
  startBusy?: boolean;
  top?: ReactNode;
  disabled?: boolean;
  note?: ReactNode;
}) {
  const [text, setText] = useState(start);
  const [busy, setBusy] = useState(startBusy);
  return (
    <Composer
      value={text}
      onChange={setText}
      onSend={() => {
        setText("");
        setBusy(true);
      }}
      busy={busy}
      onStop={() => setBusy(false)}
      placeholder={busy ? "Steer the turn in progress…" : "Message Claude"}
      top={top}
      add={<AddButton />}
      settings={SETTINGS}
      folded={FOLDED}
      meter={<Meter />}
      disabled={disabled}
      note={note}
    />
  );
}

/**
 * Someone else's composer: who can message the agent, with Propose a message… beside it, which
 * opens the composer addressed to the thread's owner.
 */
function ProposingComposer({ startOpen = false }: { startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [value, setValue] = useState("");
  if (!open) {
    return (
      <ComposerViewOnly
        action={
          <Button
            size="compact-sm"
            variant="light"
            color="teal"
            leftSection={<ChatTeardropDotsIcon size={14} />}
            onClick={() => setOpen(true)}
          >
            Propose a message…
          </Button>
        }
      >
        Only Alexander can message this agent.
      </ComposerViewOnly>
    );
  }
  return (
    <Composer
      value={value}
      onChange={setValue}
      onSend={() => setValue("")}
      recipient={{
        name: "Alexander",
        avatar: <PreviewFace who="thealexample" size={20} />,
        agent: "Claude",
        onCancel: () => setOpen(false),
      }}
    />
  );
}

/** An agent's skills, as `$` offers them: each goes in as its name, which the agent reads as text. */
const SKILL_ITEMS: ReadonlyArray<PickerItem> = [
  ["pr_review", "Review the open pull request"],
  ["deploy_check", "Check a deploy before it goes out"],
  ["write_tests", "Write tests for what changed"],
].map(([name = "", subtitle]) => ({
  key: name,
  label: name,
  subtitle,
  icon: <LightningIcon size={16} />,
  text: "$" + name,
}));

const SKILLS: IslandPicker = {
  char: "$",
  label: "Skills",
  search: (query) => SKILL_ITEMS.filter((item) => item.label.includes(query)),
  prompt: "Type a skill’s name",
  empty: "No skills match",
  minQueryLength: 0,
};

/** Commands, as `/` offers them at the start of the message, the only place a command line reads one. */
const COMMAND_ITEMS: ReadonlyArray<PickerItem> = [
  ["review", "Review the changes so far"],
  ["compact", "Summarize the thread to free up context"],
  ["init", "Write an AGENTS.md for the project"],
].map(([name = "", subtitle]) => ({
  key: name,
  label: "/" + name,
  subtitle,
  icon: <TerminalIcon size={16} />,
  text: "/" + name,
}));

const COMMANDS: IslandPicker = {
  char: "/",
  at: "start",
  label: "Commands",
  search: (query) => COMMAND_ITEMS.filter((item) => item.key.includes(query)),
  prompt: "Type a command",
  empty: "No commands match",
  minQueryLength: 0,
};

/**
 * A composer for an agent with commands: pickers that insert text rather than islands, and a +
 * menu that inserts through the composer's handle, keeping the caret.
 */
function CommandsComposer() {
  const [text, setText] = useState("");
  const composer = useRef<ComposerHandle>(null);
  return (
    <Composer
      ref={composer}
      add={
        <Menu position="top-start" shadow="md" width={220}>
          <Menu.Target>
            <ActionIcon variant="subtle" color="gray" aria-label="Add">
              <PlusIcon size={16} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item
              leftSection={<LightningIcon size={14} />}
              onClick={() => composer.current?.insert("$")}
            >
              Use a skill
            </Menu.Item>
            <Menu.Label>Commands</Menu.Label>
            {COMMAND_ITEMS.map((item) => (
              <Menu.Item
                key={item.key}
                leftSection={<TerminalIcon size={14} />}
                onClick={() => composer.current?.insert(item.label + " ", { at: "start" })}
              >
                {item.label}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
      }
      value={text}
      onChange={setText}
      onSend={() => setText("")}
      placeholder="Message the agent. / for a command, $ for a skill"
      pickers={[COMMANDS, SKILLS]}
      mentions={null}
    />
  );
}

/** A composer offering the thread's suggested next message, which Tab fills in. */
function SuggestingComposer() {
  const [text, setText] = useState("");
  return (
    <Composer
      value={text}
      onChange={setText}
      onSend={() => setText("")}
      placeholder="Message Claude"
      suggestion="Run the tests again and fix what fails"
      add={<AddButton />}
    />
  );
}

/** The + menu, with the other ways to send under what it attaches. */
function AddMenuWithSendOptions() {
  return (
    <Menu position="top-start" shadow="md" width={220}>
      <Menu.Target>
        <ActionIcon variant="subtle" color="gray" aria-label="Add">
          <PlusIcon size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item leftSection={<PaperclipIcon size={14} />}>Attach files</Menu.Item>
        <Menu.Item leftSection={<TerminalIcon size={14} />}>Commands</Menu.Item>
        <Menu.Divider />
        <Menu.Label>Send</Menu.Label>
        <Menu.Item leftSection={<TargetIcon size={14} />}>Send as the goal</Menu.Item>
        <Menu.Item leftSection={<GitDiffIcon size={14} />}>Review changes…</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

export function Composers() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Composer"
        description="Where a message to an agent is written, the settings it goes with, and how close the agent is to its limits."
      />

      <Entry
        name="Composer"
        from="@graffiti/ui/markdown/Composer"
        wide
        purpose="One bordered box: what goes with the message on top, the field, then a bar of settings as chips and a round Send, filled with the page’s accent (spruce outside one) once there’s something to send, and joined by Stop while a turn runs. Narrow, the settings fold into one chip. Offline and no-engine states say why it can’t send, in the composer itself. The field is the Markdown editor: formatting is typed or picked from the selection’s toolbar, and ⌘Enter sends. Given a recipient, it’s a message proposed to the thread’s owner instead of the agent: on the proposal’s tint, under a line naming them and the agent, with Send reading Propose to them."
      >
        <Variant label="a turn running, with the goal and attachments">
          <DemoComposer
            startBusy
            top={
              <>
                <ComposerLine
                  icon={FlagIcon}
                  action={
                    <ActionIcon size="sm" variant="subtle" color="gray" aria-label="Clear the goal">
                      <XIcon size={12} />
                    </ActionIcon>
                  }
                >
                  <b>Goal</b> Uploads survive a 503 from R2 without losing parts.
                </ComposerLine>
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
              </>
            }
          />
        </Variant>
        <Variant label="Host offline: Send is off, and the note beside it says why">
          <DemoComposer
            start="Also cover the multipart abort path"
            disabled
            note={
              <>
                <CloudSlashIcon size={14} />
                <span>Can’t send while your host is offline</span>
              </>
            }
          />
        </Variant>
        <Variant label="No engine yet">
          <DemoComposer
            disabled
            top={
              <Notice tone="neutral" running>
                Starting Claude on mac-mini…
              </Notice>
            }
          />
        </Variant>
        <Variant label="Formatted: the field writes Markdown, with references and emoji">
          <DemoComposer
            start={
              "Retries on **503** lose the last part. Repro:\n\n1. Upload 3 parts\n2. Fail the second with `503`"
            }
          />
        </Variant>
        <Variant label="Commands and skills: / at the start and $ anywhere insert plain text, which the agent reads; the + menu inserts through the composer’s handle, keeping the caret">
          <CommandsComposer />
        </Variant>
        <Variant label="A suggested next message: it shows in the empty field, and Tab fills it in">
          <SuggestingComposer />
        </Variant>
        <Variant label="Draft restored">
          <DemoComposer
            start="Also cover the multipart abort path"
            top={
              <ComposerLine
                icon={ArrowClockwiseIcon}
                action={
                  <Button size="compact-xs" variant="subtle" color="gray">
                    Discard
                  </Button>
                }
              >
                Restored your unsent draft.
              </ComposerLine>
            }
          />
        </Variant>
        <Variant label="On a page with an accent: Send fills with it once there’s something to send">
          <div className={ACCENT_CLASS} style={accentStyle("#0f766e")}>
            <DemoComposer start="Ship it behind a flag first" />
          </div>
        </Variant>
        <Variant label="Narrow: settings fold into one chip">
          <div style={{ maxWidth: 380 }}>
            <DemoComposer startBusy />
          </div>
        </Variant>
        <Variant label="Proposing: recipient addresses it to the thread’s owner, who sends, edits, or declines it">
          <ProposingComposer startOpen />
        </Variant>
        <Variant label="Sending: the field is read-only and Send shows the spinner">
          <Composer
            value="Also cover the multipart abort path."
            onChange={() => {}}
            onSend={() => {}}
            sending
            add={<AddButton />}
          />
        </Variant>
        <Variant label="Stopping: Stop shows the spinner while the interrupt is on its way">
          <Composer
            value=""
            onChange={() => {}}
            onSend={() => {}}
            busy
            onStop={() => {}}
            stopping
            placeholder="Steer the turn in progress…"
            add={<AddButton />}
          />
        </Variant>
        <Variant label="Other ways to send go in the + menu, so Send stays one button">
          <Composer
            value="Move the nightly cron to Workflows"
            onChange={() => {}}
            onSend={() => {}}
            add={<AddMenuWithSendOptions />}
          />
        </Variant>
      </Entry>

      <Entry
        name="ComposerViewOnly"
        from="@graffiti/ui/ComposerViewOnly"
        wide
        purpose="In the composer’s place for someone who can read a thread but not write to it: one line saying who can steer, never a disabled field, and what they can do instead."
      >
        <Variant label="View only">
          <ComposerViewOnly>Only Alex can steer this thread.</ComposerViewOnly>
        </Variant>
        <Variant label="with something they can do instead">
          <ComposerViewOnly
            action={
              <Button
                size="compact-sm"
                variant="default"
                leftSection={<ChatCircleDotsIcon size={14} />}
              >
                Ask about this thread
              </Button>
            }
          >
            Only Alex can steer this thread.
          </ComposerViewOnly>
        </Variant>
        <Variant label="Propose a message… opens the composer addressed to the owner">
          <ProposingComposer />
        </Variant>
      </Entry>

      <Entry
        name="ComposerChip and ComposerLine"
        imports={`import { ComposerChip } from "@graffiti/ui/ComposerChip"\nimport { ComposerLine } from "@graffiti/ui/ComposerLine"`}
        purpose="A setting in the composer’s bar, as a chip to change in one click (the engine chip names its account, with more in its tooltip), and a line across the composer’s top for the goal or a restored draft."
      />

      <Entry
        name="UsageMeter"
        from="@graffiti/ui/UsageMeter"
        purpose="A small ring and percentage for the tightest limit only, yellow near it; clicking opens every window as a ProgressLabel."
      >
        <Variant label="64% of the 5-hour window">
          <div>
            <Meter />
          </div>
        </Variant>
        <Variant label="near a limit">
          <div>
            <UsageMeter
              windows={[
                { name: "5-hour window", detail: "resets at 3:40 PM", value: 92 },
                { name: "Weekly", detail: "resets Monday", value: 51 },
              ]}
            />
          </div>
        </Variant>
        <Variant label="with the app’s own controls under the windows">
          <div>
            <UsageMeter
              windows={[
                { name: "5-hour window", detail: "resets at 3:40 PM", value: 64 },
                { name: "Context window", detail: "this thread", value: 42 },
              ]}
            >
              <Stack gap={2}>
                {[
                  ["System prompt", "4k"],
                  ["Tools", "12k"],
                  ["Messages", "68k"],
                ].map(([part, size]) => (
                  <Group key={part} justify="space-between">
                    <Text size="xs" c="dimmed">
                      {part}
                    </Text>
                    <Text size="xs">{size}</Text>
                  </Group>
                ))}
              </Stack>
              <Button size="compact-sm" variant="default">
                Compact
              </Button>
            </UsageMeter>
          </div>
        </Variant>
      </Entry>

      <Entry
        name="DiffSize"
        from="@graffiti/ui/DiffSize"
        purpose="How big a change is: a bar that grows with it, split by lines added and removed, then the counts. Bastion’s threads and the Code tool’s merge requests both draw it."
      >
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <DiffSize added={61} removed={3} files={1} />
          <DiffSize added={189} removed={23} files={4} />
          <DiffSize added={1204} removed={877} files={38} />
          <DiffSize added={4} removed={4} />
        </div>
      </Entry>
    </Stack>
  );
}
