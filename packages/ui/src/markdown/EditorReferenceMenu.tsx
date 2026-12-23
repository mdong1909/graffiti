import { useRepositionBubbleMenu } from "@graffiti/client/markdown/bubbleMenus.ts";
import { ActionIcon, Divider, Group, Paper, Tooltip } from "@mantine/core";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";

import { selectedReference } from "./editorCards.ts";
import type { Island } from "./islands.ts";
import { referenceActions } from "./referenceActions.ts";
import { ToolbarButton } from "./ToolbarButton.tsx";

import classes from "./editor.module.css";

/**
 * A selected reference's toolbar, floating over it: what kind of thing it is, then its actions
 * (`referenceActions`), the same ones its right-click menu lists, in the same order. Delete is
 * an icon at the end.
 */
export function EditorReferenceMenu({
  editor,
  islands,
}: {
  editor: Editor;
  islands: ReadonlyArray<Island>;
}) {
  const selected = useEditorState({
    editor,
    selector: ({ editor: current }) => selectedReference(current.state, islands),
    equalityFn: (a, b) =>
      a?.pos === b?.pos &&
      a?.href === b?.href &&
      a?.kind === b?.kind &&
      a?.card === b?.card &&
      a?.canShowAsCard === b?.canShowAsCard,
  });
  const actions = selected ? referenceActions(editor, selected) : [];
  useRepositionBubbleMenu(editor, "referenceMenu", selected);
  return (
    <BubbleMenu
      editor={editor}
      pluginKey="referenceMenu"
      options={{ placement: "top-start", offset: 6, shift: { padding: 8 } }}
      shouldShow={({ editor: current, state }) =>
        current.isEditable && selectedReference(state, islands) !== null
      }
    >
      {selected && (
        <Paper
          className={classes.toolbar}
          radius="md"
          shadow="md"
          withBorder
          role="toolbar"
          aria-label={selected.kind ?? "Reference"}
        >
          <Group gap={2} wrap="nowrap">
            {selected.kind && (
              <>
                <span className={classes.toolbarLabel}>{selected.kind}</span>
                <Divider orientation="vertical" mx={4} />
              </>
            )}
            {actions.map((action) =>
              action.danger ? (
                <Group key={action.id} gap={2} wrap="nowrap">
                  <Divider orientation="vertical" mx={4} />
                  <Tooltip label={action.label} openDelay={400}>
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      aria-label={action.label}
                      onClick={action.run}
                    >
                      <action.icon size={16} />
                    </ActionIcon>
                  </Tooltip>
                </Group>
              ) : (
                <ToolbarButton
                  key={action.id}
                  icon={action.icon}
                  label={action.label}
                  onClick={action.run}
                />
              ),
            )}
          </Group>
        </Paper>
      )}
    </BubbleMenu>
  );
}
