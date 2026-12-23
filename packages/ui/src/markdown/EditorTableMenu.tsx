import { ActionIcon, Menu } from "@mantine/core";
import {
  ColumnsPlusLeft,
  ColumnsPlusRight,
  DotsThree,
  RowsPlusBottom,
  RowsPlusTop,
  Trash,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { Editor } from "@tiptap/core";
import type { ChainedCommands } from "@tiptap/core";
import { BubbleMenu } from "@tiptap/react/menus";

interface TableAction {
  label: string;
  icon: Icon;
  run: (chain: ChainedCommands) => ChainedCommands;
  danger?: boolean | undefined;
}

const ADD: ReadonlyArray<TableAction> = [
  { label: "Insert row above", icon: RowsPlusTop, run: (chain) => chain.addRowBefore() },
  { label: "Insert row below", icon: RowsPlusBottom, run: (chain) => chain.addRowAfter() },
  { label: "Insert column left", icon: ColumnsPlusLeft, run: (chain) => chain.addColumnBefore() },
  { label: "Insert column right", icon: ColumnsPlusRight, run: (chain) => chain.addColumnAfter() },
];

const DELETE: ReadonlyArray<TableAction> = [
  { label: "Delete row", icon: Trash, run: (chain) => chain.deleteRow() },
  { label: "Delete column", icon: Trash, run: (chain) => chain.deleteColumn() },
  { label: "Delete table", icon: Trash, run: (chain) => chain.deleteTable(), danger: true },
];

function isElement(node: Node): node is Element {
  return node.nodeType === Node.ELEMENT_NODE;
}

/** The table around the cursor, drawn, or null when the cursor isn't in one. */
function tableAtCursor(editor: Editor): HTMLTableElement | null {
  const { node } = editor.view.domAtPos(editor.state.selection.from);
  const element = isElement(node) ? node : node.parentElement;
  return element?.closest("table") ?? null;
}

/**
 * One button at the top right of the table the cursor is in, opening what can be done to its
 * rows and columns. It stays out of the way of the formatting toolbar, which shows instead
 * while text is selected.
 */
export function EditorTableMenu({ editor }: { editor: Editor }) {
  return (
    <BubbleMenu
      editor={editor}
      pluginKey="tableMenu"
      options={{ placement: "top-end", offset: 4, flip: false }}
      getReferencedVirtualElement={() => {
        const table = tableAtCursor(editor);
        return table && { getBoundingClientRect: () => table.getBoundingClientRect() };
      }}
      shouldShow={({ editor: current, view, state }) => {
        const { selection } = state;
        // A selection across cells carries the cell it started in.
        const cells = "$anchorCell" in selection;
        if (!current.isEditable || !current.isActive("table") || !(selection.empty || cells)) {
          return false;
        }
        return (
          view.hasFocus() || (view.dom.parentElement?.contains(document.activeElement) ?? false)
        );
      }}
    >
      {/* Inside the bubble, so using the menu doesn't count as leaving the editor. */}
      <Menu position="bottom-end" offset={4} withinPortal={false} shadow="md">
        <Menu.Target>
          <ActionIcon variant="default" size="sm" aria-label="Table options">
            <DotsThree size={16} weight="bold" />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <TableActions editor={editor} />
        </Menu.Dropdown>
      </Menu>
    </BubbleMenu>
  );
}

/** The menu's items, drawn as it opens, so each knows whether it applies where the cursor is. */
function TableActions({ editor }: { editor: Editor }) {
  const item = ({ label, icon: ItemIcon, run, danger }: TableAction) => (
    <Menu.Item
      key={label}
      {...(danger && { color: "red" })}
      leftSection={<ItemIcon size={16} />}
      disabled={!run(editor.can().chain()).run()}
      onClick={() => run(editor.chain().focus()).run()}
    >
      {label}
    </Menu.Item>
  );
  return (
    <>
      {ADD.map(item)}
      <Menu.Divider />
      {DELETE.map(item)}
    </>
  );
}
