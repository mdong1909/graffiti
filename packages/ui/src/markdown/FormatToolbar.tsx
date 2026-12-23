import { useRepositionBubbleMenu } from "@graffiti/client/markdown/bubbleMenus.ts";
import { ActionIcon, Button, Divider, Group, Menu, Paper, TextInput, Tooltip } from "@mantine/core";
import {
  CaretDown,
  Check,
  Code,
  LinkBreak,
  LinkSimple,
  TextB,
  TextItalic,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { Editor, EditorEvents } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { useEffect, useState } from "react";
import type { KeyboardEvent } from "react";

import { activeBlock, TURN_INTO_BLOCKS } from "./editorBlocks.ts";
import { asksForLinkField, FORMAT_MENU, openLinkField } from "./editorLinks.ts";
import { ToolbarTip } from "./ToolbarTip.tsx";

import classes from "./editor.module.css";

const MARKS: ReadonlyArray<{
  mark: "bold" | "italic" | "code";
  label: string;
  keys: ReadonlyArray<string>;
  icon: Icon;
}> = [
  { mark: "bold", label: "Bold", keys: ["mod", "B"], icon: TextB },
  { mark: "italic", label: "Italic", keys: ["mod", "I"], icon: TextItalic },
  { mark: "code", label: "Code", keys: ["mod", "E"], icon: Code },
];

/**
 * The formatting a selection offers: what block it's in (and what to turn it into), bold, italic,
 * code, and a link. Everything else is typed: Markdown at the start of a line, or `/`. The link
 * button (or ⌘K, `openLinkField`) turns the toolbar into the link's address field, so it never
 * opens a second popup. The field is for the text selected when it opened, so selecting anything
 * else brings the toolbar back.
 */
export function FormatToolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive("bold"),
      italic: current.isActive("italic"),
      code: current.isActive("code"),
      link: current.isActive("link"),
      href: String(current.getAttributes("link")["href"] ?? ""),
      block: activeBlock(current),
    }),
  });
  const [editingLink, setEditingLink] = useState(false);
  useEffect(() => {
    const follow = ({ transaction }: EditorEvents["transaction"]) => {
      if (asksForLinkField(transaction)) {
        setEditingLink(true);
      } else if (transaction.selectionSet) {
        setEditingLink(false);
      }
    };
    editor.on("transaction", follow);
    return () => {
      editor.off("transaction", follow);
    };
  }, [editor]);
  useRepositionBubbleMenu(editor, FORMAT_MENU, editingLink || null);

  if (editingLink) {
    return (
      <Paper className={classes.toolbar} radius="md" shadow="md" withBorder>
        <LinkField
          editor={editor}
          href={state.href}
          linked={state.link}
          onDone={() => setEditingLink(false)}
        />
      </Paper>
    );
  }

  const BlockIcon = state.block?.icon;
  return (
    <Paper
      className={classes.toolbar}
      radius="md"
      shadow="md"
      withBorder
      role="toolbar"
      aria-label="Formatting"
    >
      <Group gap={2} wrap="nowrap">
        {/* Inside the toolbar, so picking a block doesn't count as leaving the editor. */}
        <Menu position="bottom-start" offset={6} withinPortal={false} shadow="md">
          <Menu.Target>
            <Button
              variant="subtle"
              color="gray"
              size="compact-sm"
              h={28}
              px={8}
              fw={400}
              c="var(--mantine-color-text)"
              aria-label="Turn into"
              leftSection={BlockIcon && <BlockIcon size={16} />}
              rightSection={<CaretDown size={12} />}
            >
              {state.block?.title ?? "Text"}
            </Button>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Label>Turn into</Menu.Label>
            {TURN_INTO_BLOCKS.map((block) => (
              <Menu.Item
                key={block.id}
                leftSection={<block.icon size={16} />}
                rightSection={
                  block.id === state.block?.id ? (
                    <Check size={14} />
                  ) : (
                    block.markdown && <span className={classes.menuHint}>{block.markdown}</span>
                  )
                }
                onClick={() => block.turnInto?.(editor)}
              >
                {block.title}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
        <Divider orientation="vertical" mx={4} />
        {MARKS.map(({ mark, label, keys, icon: MarkIcon }) => (
          <Tooltip key={mark} label={<ToolbarTip label={label} keys={keys} />} openDelay={400}>
            <ActionIcon
              variant={state[mark] ? "light" : "subtle"}
              {...(!state[mark] && { color: "gray" })}
              aria-label={label}
              aria-pressed={state[mark]}
              onClick={() => editor.chain().focus().toggleMark(mark).run()}
            >
              <MarkIcon size={16} />
            </ActionIcon>
          </Tooltip>
        ))}
        <Tooltip label={<ToolbarTip label="Link" keys={["mod", "K"]} />} openDelay={400}>
          <ActionIcon
            variant={state.link ? "light" : "subtle"}
            {...(!state.link && { color: "gray" })}
            aria-label="Link"
            aria-pressed={state.link}
            onClick={() => openLinkField(editor)}
          >
            <LinkSimple size={16} />
          </ActionIcon>
        </Tooltip>
      </Group>
    </Paper>
  );
}

/** The link's address: Enter sets it, an empty address or the button removes it, Esc goes back. */
function LinkField({
  editor,
  href,
  linked,
  onDone,
}: {
  editor: Editor;
  href: string;
  linked: boolean;
  onDone: () => void;
}) {
  const [value, setValue] = useState(href);
  const apply = () => {
    const url = value.trim();
    const chain = editor.chain().focus().extendMarkRange("link");
    if (url) {
      chain.setLink({ href: url }).run();
    } else {
      chain.unsetLink().run();
    }
    onDone();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault();
      apply();
    } else if (event.key === "Escape") {
      event.preventDefault();
      editor.commands.focus();
      onDone();
    }
  };
  return (
    <Group gap={4} wrap="nowrap">
      <TextInput
        size="xs"
        variant="unstyled"
        className={classes.linkInput}
        placeholder="Paste or type a link"
        aria-label="Link URL"
        value={value}
        onChange={(event) => setValue(event.currentTarget.value)}
        onKeyDown={onKeyDown}
        data-autofocus
        autoFocus
      />
      <Tooltip label="Apply" openDelay={400}>
        <ActionIcon variant="subtle" color="gray" aria-label="Apply" onClick={apply}>
          <Check size={16} />
        </ActionIcon>
      </Tooltip>
      {linked && (
        <Tooltip label="Remove link" openDelay={400}>
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label="Remove link"
            onClick={() => {
              editor.chain().focus().extendMarkRange("link").unsetLink().run();
              onDone();
            }}
          >
            <LinkBreak size={16} />
          </ActionIcon>
        </Tooltip>
      )}
    </Group>
  );
}
