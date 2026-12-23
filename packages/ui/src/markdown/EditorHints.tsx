/**
 * What the editor beside it can do, said the same way everywhere it's used: the characters that
 * open its pickers as keycaps, and Formatting help. An app with help of its own opens it through
 * `onHelp`; without, Formatting help is a short reference in a `Dialog`. Loads nothing from TipTap,
 * so it can render on the server next to an editor that loads later.
 */
import { ActionIcon, Button, Group, Stack, Text, Tooltip } from "@mantine/core";
import { TextAaIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { KeyCaps } from "../KeyCaps.tsx";
import { ListRow } from "../ListRow.tsx";
import { RowList } from "../RowList.tsx";
import { EDITOR_BLOCKS, EDITOR_MARKS } from "./editorBlocks.ts";

/** One character that opens a picker, and what it inserts. */
export interface EditorHint {
  /** What's typed: `@`, `~`, `:`. */
  trigger: string;
  /** One word for the row: "Person". */
  label: string;
  /** A short sentence for Formatting help: "Mention someone". */
  description: string;
}

/**
 * The editor's pickers as keycaps (`hints`, in the order the app wants them read), then
 * Formatting help. `onHelp` opens the app's own help on writing in place of the built-in
 * reference; `submit` adds ⌘Enter to that reference, for an editor that sends on it. `compact`
 * leaves out the keycaps and shows Formatting help as one small Aa button, for a composer that
 * should stay quiet.
 */
export function EditorHints({
  hints,
  submit = false,
  compact = false,
  onHelp,
}: {
  hints: ReadonlyArray<EditorHint>;
  submit?: boolean | undefined;
  compact?: boolean | undefined;
  onHelp?: (() => void) | undefined;
}) {
  const help = <FormattingHelp hints={hints} submit={submit} compact={compact} onHelp={onHelp} />;
  if (compact) {
    return help;
  }
  return (
    <Group gap={10} wrap="wrap" style={{ userSelect: "none" }}>
      {hints.map((hint) => (
        <Group key={hint.trigger} gap={4} wrap="nowrap">
          <KeyCaps keys={[hint.trigger]} />
          <Text size="xs" c="dimmed">
            {hint.label}
          </Text>
        </Group>
      ))}
      {help}
    </Group>
  );
}

function FormattingHelp({
  hints,
  submit,
  compact,
  onHelp,
}: {
  hints: ReadonlyArray<EditorHint>;
  submit: boolean;
  compact: boolean;
  onHelp?: (() => void) | undefined;
}) {
  const [opened, setOpened] = useState(false);
  const open = () => setOpened(true);
  const button = compact ? (
    <Tooltip label="Formatting help">
      <ActionIcon
        variant="subtle"
        color="gray"
        size={24}
        aria-label="Formatting help"
        onClick={onHelp ?? open}
      >
        <TextAaIcon size={16} />
      </ActionIcon>
    </Tooltip>
  ) : (
    <Button variant="subtle" color="gray" size="compact-xs" onClick={onHelp ?? open}>
      Formatting help
    </Button>
  );
  if (onHelp) {
    return button;
  }
  return (
    <>
      {button}
      <Dialog
        opened={opened}
        onClose={() => setOpened(false)}
        icon={TextAaIcon}
        title="Formatting help"
      >
        <FormSection>
          <QuickReference hints={hints} submit={submit} />
        </FormSection>
      </Dialog>
    </>
  );
}

/** The built-in reference: the pickers, block Markdown, text marks, and shortcuts. */
function QuickReference({ hints, submit }: { hints: ReadonlyArray<EditorHint>; submit: boolean }) {
  const blocks = EDITOR_BLOCKS.filter((block) => block.markdown);
  return (
    <Stack gap="md" style={{ userSelect: "none" }}>
      <HelpGroup title="Insert">
        {hints.map((hint) => (
          <HelpRow key={hint.trigger} keys={[hint.trigger]} label={hint.description} />
        ))}
        <HelpRow keys={["/"]} label="Insert a block" />
      </HelpGroup>
      <HelpGroup title="At the start of a line">
        {blocks.map((block) => (
          <HelpRow key={block.id} keys={[block.markdown ?? ""]} label={block.title} />
        ))}
      </HelpGroup>
      <HelpGroup title="Text">
        {EDITOR_MARKS.map((mark) => (
          <HelpRow key={mark.label} keys={[mark.markdown]} label={mark.label} />
        ))}
        <HelpRow keys={["mod", "K"]} label="Link selected text" />
        {submit && <HelpRow keys={["mod", "Enter"]} label="Send" />}
      </HelpGroup>
      <Text size="xs" c="dimmed">
        Select text for the formatting toolbar. Paste a link to show a preview.
      </Text>
    </Stack>
  );
}

/** A group of the reference's rows, under a small heading, laid out as `ShortcutList`'s are. */
function HelpGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack gap={4}>
      <Text size="xs" fw={600} c="dimmed">
        {title}
      </Text>
      <RowList>{children}</RowList>
    </Stack>
  );
}

/**
 * One row: what it does, with its keys at the end. Markdown syntax isn't a declared shortcut,
 * so this is `ShortcutList`'s row drawn from keys rather than `ShortcutList` itself.
 */
function HelpRow({ keys, label }: { keys: ReadonlyArray<string>; label: string }) {
  return <ListRow title={label} end={<KeyCaps keys={keys} />} />;
}
