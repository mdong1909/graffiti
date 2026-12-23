import { useRepositionBubbleMenu } from "@graffiti/client/markdown/bubbleMenus.ts";
import { Divider, Group, Paper } from "@mantine/core";
import {
  ArrowSquareOutIcon,
  LinkBreakIcon,
  PencilSimpleIcon,
  SwapIcon,
} from "@phosphor-icons/react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";

import { caretLink, editLink, linkLabel, showLinkAsReference, unlink } from "./editorLinks.ts";
import type { PastedLink } from "./editorPaste.ts";
import { ToolbarButton } from "./ToolbarButton.tsx";

import classes from "./editor.module.css";

/**
 * With the caret in a link the app recognizes, a toolbar over it: the link, then Show as what it
 * would become if pasted again (the accent, since it's why the toolbar is there), Edit, Unlink,
 * and Open. A link that already reads as its reference, or one nothing recognizes, gets none.
 */
export function EditorLinkMenu({
  editor,
  pasteLink,
}: {
  editor: Editor;
  pasteLink: (url: string) => PastedLink | null;
}) {
  const link = useEditorState({
    editor,
    selector: ({ editor: current }) => caretLink(current.state, pasteLink),
    equalityFn: (a, b) => a?.from === b?.from && a?.to === b?.to && a?.href === b?.href,
  });
  useRepositionBubbleMenu(editor, "linkMenu", link);
  return (
    <BubbleMenu
      editor={editor}
      pluginKey="linkMenu"
      options={{ placement: "top-start", offset: 6, shift: { padding: 8 } }}
      shouldShow={({ editor: current, view, state }) =>
        current.isEditable && view.hasFocus() && caretLink(state, pasteLink) !== null
      }
    >
      {link && (
        <Paper
          className={classes.toolbar}
          radius="md"
          shadow="md"
          withBorder
          role="toolbar"
          aria-label="Link"
        >
          <Group gap={2} wrap="nowrap">
            <span className={classes.toolbarLabel} title={link.href}>
              {linkLabel(link.href)}
            </span>
            <Divider orientation="vertical" mx={4} />
            <ToolbarButton
              icon={SwapIcon}
              label={link.becomes.kind ? `Show as ${link.becomes.kind}` : "Show as reference"}
              primary
              onClick={() => showLinkAsReference(editor, link)}
            />
            <ToolbarButton
              icon={PencilSimpleIcon}
              label="Edit"
              keys={["mod", "K"]}
              onClick={() => editLink(editor, link)}
            />
            <ToolbarButton
              icon={LinkBreakIcon}
              label="Unlink"
              onClick={() => unlink(editor, link)}
            />
            <ToolbarButton
              icon={ArrowSquareOutIcon}
              label="Open"
              onClick={() => window.open(link.href, "_blank", "noopener")}
            />
          </Group>
        </Paper>
      )}
    </BubbleMenu>
  );
}
