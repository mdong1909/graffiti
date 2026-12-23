import { matchTier, mixByMatch } from "@graffiti/shared/search/rank.ts";
import {
  CheckSquare,
  Code,
  ListBullets,
  ListNumbers,
  Minus,
  Quotes,
  Table,
  TextAa,
  TextHOne,
  TextHThree,
  TextHTwo,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
/**
 * The blocks the editor can make, each with its icon, name, and the Markdown that makes it when
 * typed at the start of a line. The slash menu lists them, and the toolbar's block menu turns
 * the selection into one, so both say the same thing the same way, and each row teaches its
 * Markdown shortcut.
 */
import type { Editor, Range } from "@tiptap/core";

export interface EditorBlock {
  id: string;
  title: string;
  icon: Icon;
  /** What typed at the start of a line makes this block, shown beside it. */
  markdown?: string | undefined;
  /** Other words it's found by in the slash menu. */
  keywords: ReadonlyArray<string>;
  /** Whether the selection's block is this one, for the toolbar's block menu. */
  isActive?: ((editor: Editor) => boolean) | undefined;
  /** Turns the current block into this one. Blocks without it can only be inserted. */
  turnInto?: ((editor: Editor) => void) | undefined;
  /** Inserts the block in place of `range`, the typed `/` and query. */
  insert: (editor: Editor, range: Range) => void;
}

/** Blocks that text turns into, in the order both menus list them. */
const TEXT_BLOCKS: ReadonlyArray<Omit<EditorBlock, "insert">> = [
  {
    id: "text",
    title: "Text",
    icon: TextAa,
    keywords: ["paragraph", "plain"],
    isActive: (editor) => editor.isActive("paragraph") && !inList(editor),
    turnInto: (editor) => liftOutOfLists(editor).setParagraph().run(),
  },
  {
    id: "heading-1",
    title: "Heading 1",
    icon: TextHOne,
    markdown: "#",
    keywords: ["title", "h1"],
    isActive: (editor) => editor.isActive("heading", { level: 1 }),
    turnInto: (editor) => liftOutOfLists(editor).setHeading({ level: 1 }).run(),
  },
  {
    id: "heading-2",
    title: "Heading 2",
    icon: TextHTwo,
    markdown: "##",
    keywords: ["subtitle", "h2"],
    isActive: (editor) => editor.isActive("heading", { level: 2 }),
    turnInto: (editor) => liftOutOfLists(editor).setHeading({ level: 2 }).run(),
  },
  {
    id: "heading-3",
    title: "Heading 3",
    icon: TextHThree,
    markdown: "###",
    keywords: ["h3"],
    isActive: (editor) => editor.isActive("heading", { level: 3 }),
    turnInto: (editor) => liftOutOfLists(editor).setHeading({ level: 3 }).run(),
  },
  {
    id: "bullet-list",
    title: "Bulleted list",
    icon: ListBullets,
    markdown: "-",
    keywords: ["unordered", "ul", "bullets"],
    isActive: (editor) => editor.isActive("bulletList"),
    turnInto: (editor) => toggleList(editor, "bulletList"),
  },
  {
    id: "ordered-list",
    title: "Numbered list",
    icon: ListNumbers,
    markdown: "1.",
    keywords: ["ordered", "ol", "numbers"],
    isActive: (editor) => editor.isActive("orderedList"),
    turnInto: (editor) => toggleList(editor, "orderedList"),
  },
  {
    id: "task-list",
    title: "To-do list",
    icon: CheckSquare,
    markdown: "[ ]",
    keywords: ["task", "checkbox", "todo"],
    isActive: (editor) => editor.isActive("taskList"),
    turnInto: (editor) => toggleList(editor, "taskList"),
  },
  {
    id: "quote",
    title: "Quote",
    icon: Quotes,
    markdown: ">",
    keywords: ["blockquote", "callout"],
    isActive: (editor) => editor.isActive("blockquote"),
    turnInto: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
  {
    id: "code",
    title: "Code",
    icon: Code,
    markdown: "```",
    keywords: ["code block", "fence", "snippet"],
    isActive: (editor) => editor.isActive("codeBlock"),
    turnInto: (editor) => editor.chain().focus().toggleCodeBlock().run(),
  },
];

/** Every block, for the slash menu: the text blocks, then those that are only inserted. */
export const EDITOR_BLOCKS: ReadonlyArray<EditorBlock> = [
  ...TEXT_BLOCKS.map((block) => ({
    ...block,
    insert: (editor: Editor, range: Range) => {
      editor.chain().focus().deleteRange(range).run();
      block.turnInto?.(editor);
    },
  })),
  {
    id: "table",
    title: "Table",
    icon: Table,
    keywords: ["grid", "columns"],
    insert: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertTable({ rows: 3, cols: 2, withHeaderRow: true })
        .run(),
  },
  {
    id: "divider",
    title: "Divider",
    icon: Minus,
    markdown: "---",
    keywords: ["rule", "hr", "separator", "line"],
    insert: (editor, range) => editor.chain().focus().deleteRange(range).setHorizontalRule().run(),
  },
];

/** The blocks the toolbar's block menu offers: those text can be turned into. */
/** A text mark the editor makes from Markdown as it's closed. */
export interface EditorMark {
  label: string;
  /** What's typed, shown as an example: `**bold**`. */
  markdown: string;
}

/** The text marks typed Markdown makes, for help that teaches them. */
export const EDITOR_MARKS: ReadonlyArray<EditorMark> = [
  { label: "Bold", markdown: "**bold**" },
  { label: "Italic", markdown: "_italic_" },
  { label: "Code", markdown: "`code`" },
];

export const TURN_INTO_BLOCKS: ReadonlyArray<EditorBlock> = EDITOR_BLOCKS.filter(
  (block) => block.turnInto !== undefined,
);

/** The block the selection is in, for the toolbar's block menu to name. */
export function activeBlock(editor: Editor): EditorBlock | undefined {
  // Lists before text: a list item's paragraph is a paragraph too.
  return [...TURN_INTO_BLOCKS].reverse().find((block) => block.isActive?.(editor));
}

/**
 * The blocks a slash menu query finds, ranked as the search box ranks results (`mixByMatch`):
 * by how well the title matches, then in menu order. Blocks a keyword or their Markdown finds
 * come after every title match.
 */
export function findBlocks(blocks: ReadonlyArray<EditorBlock>, query: string): Array<EditorBlock> {
  const q = query.trim().toLowerCase();
  if (!q) {
    return [...blocks];
  }
  const found = blocks.filter(
    (block) =>
      matchTier(block.title, q) < NO_TITLE_MATCH ||
      [block.markdown ?? "", ...block.keywords].some((word) => word.toLowerCase().startsWith(q)),
  );
  return mixByMatch([found], (block) => block.title, q);
}

/** `matchTier`'s answer when the title doesn't hold the query. */
const NO_TITLE_MATCH = 6;

function inList(editor: Editor): boolean {
  return ["bulletList", "orderedList", "taskList"].some((name) => editor.isActive(name));
}

/** A chain that first takes the selection out of any list it's in. */
function liftOutOfLists(editor: Editor) {
  let chain = editor.chain().focus();
  if (editor.isActive("taskList")) {
    chain = chain.toggleTaskList();
  } else if (editor.isActive("orderedList")) {
    chain = chain.toggleOrderedList();
  } else if (editor.isActive("bulletList")) {
    chain = chain.toggleBulletList();
  }
  return chain;
}

function toggleList(editor: Editor, list: "bulletList" | "orderedList" | "taskList") {
  if (editor.isActive(list)) {
    return;
  }
  const chain = editor.chain().focus();
  if (list === "bulletList") {
    chain.toggleBulletList().run();
  } else if (list === "orderedList") {
    chain.toggleOrderedList().run();
  } else {
    chain.toggleTaskList().run();
  }
}
