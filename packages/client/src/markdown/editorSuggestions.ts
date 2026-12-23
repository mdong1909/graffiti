/**
 * Menus that open as you type a trigger (`/` for blocks, `@` for mentions), built on TipTap's
 * suggestion plugin. The plugin tracks the trigger and query; a small store hands its state to
 * React, where `EditorSuggestionPopover` draws the menu at the caret. Arrow keys, Enter, Tab and
 * Escape go to the menu while it's open.
 */
import { Extension } from "@tiptap/core";
import type { Editor, Range } from "@tiptap/core";
import type { EditorState } from "@tiptap/pm/state";
import { PluginKey } from "@tiptap/pm/state";
import { exitSuggestion, Suggestion } from "@tiptap/suggestion";
import type { SuggestionMatch, SuggestionProps, Trigger } from "@tiptap/suggestion";

export interface SuggestionState<Item> {
  items: ReadonlyArray<Item>;
  selected: number;
  query: string;
  /** True while items for the latest query are on their way. */
  loading: boolean;
  /** Where the trigger is on screen, for placing the menu. */
  rect: () => DOMRect | null;
  /** The editor, whose scrolling containers the menu follows. */
  anchor: Element;
  pick: (item: Item) => void;
}

export interface SuggestionStore<Item> {
  get: () => SuggestionState<Item> | null;
  subscribe: (listener: () => void) => () => void;
  /** Moves the highlighted row, as the pointer does. */
  select: (index: number) => void;
}

interface WritableStore<Item> extends SuggestionStore<Item> {
  set: (state: SuggestionState<Item> | null) => void;
}

function ignore(): void {}

function createStore<Item>(): WritableStore<Item> {
  let state: SuggestionState<Item> | null = null;
  const listeners = new Set<() => void>();
  const set = (next: SuggestionState<Item> | null) => {
    state = next;
    for (const listener of listeners) {
      listener();
    }
  };
  return {
    get: () => state,
    set,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    select: (index) => {
      if (state) {
        set({ ...state, selected: index });
      }
    },
  };
}

/** Items to show at once, and a promise of the full list once the rest arrive. */
export interface StreamedItems<Item> {
  items: Array<Item>;
  more: Promise<Array<Item>>;
}

function isStreamed<Item>(
  value: Array<Item> | Promise<Array<Item>> | StreamedItems<Item>,
): value is StreamedItems<Item> {
  return "more" in value;
}

/**
 * The rows to show once more arrive: those already shown, in their places (updated when `next`
 * has them too), then `next`'s new ones. A row shown is never moved or dropped, so the one under
 * the pointer or the keyboard stays put.
 */
export function keepShownRows<Item>(
  shown: ReadonlyArray<Item>,
  next: ReadonlyArray<Item>,
  key: (item: Item) => string,
): Array<Item> {
  const nextByKey = new Map(next.map((item) => [key(item), item]));
  const shownKeys = new Set(shown.map(key));
  return [
    ...shown.map((item) => nextByKey.get(key(item)) ?? item),
    ...next.filter((item) => !shownKeys.has(key(item))),
  ];
}

export interface SuggestionMenuOptions<Item> {
  name: string;
  /** The character that opens it, typed at the start of a word. Not needed with `pattern`. */
  char?: string | undefined;
  /**
   * What opens it in place of `char`: matched against the text before the caret, so it ends in
   * `$`, and says itself what may come before (a lookbehind). Its first group is the query.
   */
  pattern?: RegExp | undefined;
  /**
   * `"start"` opens it only at the start of the message, where nothing but whitespace comes
   * before the trigger in the whole document, as a command line's `/` works.
   */
  at?: "start" | undefined;
  /**
   * Items for a query. A promise shows the menu loading until it settles. `{ items, more }`
   * shows `items` at once and adds what `more` brings when it lands, keeping the rows already
   * shown where they are (`keepShownRows`), so a list matched in the browser can show before the
   * server answers.
   */
  items: (query: string) => Array<Item> | Promise<Array<Item>> | StreamedItems<Item>;
  /** Tells rows apart when `more` lands, so a row already shown keeps its place. */
  key?: ((item: Item) => string) | undefined;
  /** Replaces `range`, the trigger and query, with the picked item. */
  pick: (editor: Editor, range: Range, item: Item) => void;
  /** How long typing pauses before `items` runs, for items fetched from a server. */
  debounce?: number | undefined;
  /**
   * How many characters after the trigger open the menu, for triggers that are often just
   * punctuation (`:` in "at 5:30"). 0 by default: the trigger alone opens it.
   */
  showAfter?: number | undefined;
}

/** A suggestion menu's extension, and the store its popover reads. */
export function suggestionMenu<Item>(options: SuggestionMenuOptions<Item>) {
  const store = createStore<Item>();
  // The query whose `more` is still on its way, so the menu says it's still searching.
  let pending: string | null = null;
  const pluginKey = new PluginKey(options.name);
  const extension = Extension.create({
    name: options.name,
    addProseMirrorPlugins() {
      return [
        Suggestion<Item, Item>({
          editor: this.editor,
          char: options.char ?? "@",
          ...(options.pattern && { findSuggestionMatch: matchBefore(options.pattern) }),
          pluginKey,
          debounce: options.debounce ?? 0,
          // Nothing opens inside code, where `/` and `@` are just characters.
          allow: ({ state, range }) =>
            !inCode(state, range) && (options.at !== "start" || atStart(state, range.from)),
          shouldShow: ({ query }) => query.length >= (options.showAfter ?? 0),
          items: ({ query }) => {
            const result = options.items(query);
            if (!isStreamed(result)) {
              pending = null;
              return result;
            }
            pending = query;
            const settle = (more: Array<Item> | null) => {
              const state = store.get();
              if (pending !== query) {
                return;
              }
              pending = null;
              if (state?.query === query) {
                store.set({
                  ...state,
                  items: more
                    ? keepShownRows(state.items, more, options.key ?? String)
                    : state.items,
                  loading: false,
                });
              }
            };
            result.more.then(settle, () => settle(null));
            return result.items;
          },
          command: ({ editor, range, props }) => options.pick(editor, range, props),
          render: () => {
            let pick: (item: Item) => void = ignore;
            // TipTap reports each query twice: loading with no items, then with what came back.
            const show = (props: SuggestionProps<Item, Item>) => {
              pick = (item) => props.command(item);
              const state = store.get();
              const sameQuery = state?.query === props.query;
              store.set({
                // Rows for the last query stay while the next ones load, rather than blinking.
                items: props.loading ? (state?.items ?? []) : props.items,
                selected: sameQuery && state ? state.selected : 0,
                query: props.query,
                loading: props.loading || pending === props.query,
                rect: () => props.clientRect?.() ?? null,
                anchor: props.editor.view.dom,
                pick: (item) => pick(item),
              });
            };
            return {
              onBeforeStart: (props) => show({ ...props, loading: true }),
              onStart: show,
              onBeforeUpdate: (props) => show({ ...props, loading: true }),
              onUpdate: show,
              onKeyDown: ({ event, view }) => {
                const state = store.get();
                if (!state) {
                  return false;
                }
                if (event.key === "Escape") {
                  exitSuggestion(view, pluginKey);
                  return true;
                }
                const count = state.items.length;
                if (count === 0) {
                  return false;
                }
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  const step = event.key === "ArrowDown" ? 1 : -1;
                  store.select((state.selected + step + count) % count);
                  return true;
                }
                if (event.key === "Enter" || event.key === "Tab") {
                  const item = state.items[state.selected];
                  if (item !== undefined) {
                    state.pick(item);
                  }
                  return true;
                }
                return false;
              },
              onExit: () => store.set(null),
            };
          },
        }),
      ];
    },
  });
  return { extension, store: store satisfies SuggestionStore<Item> };
}

/** How much text before the caret a `pattern` is matched against. */
const PATTERN_REACH = 120;

/**
 * A suggestion match for `pattern` against the text before the caret in its block. Islands and
 * other inline nodes read as one placeholder character each, so offsets stay positions.
 */
export function matchBefore(pattern: RegExp) {
  return ({ $position }: Trigger): SuggestionMatch => {
    const offset = $position.parentOffset;
    const start = Math.max(0, offset - PATTERN_REACH);
    const before = $position.parent.textBetween(start, offset, undefined, "\ufffc");
    const match = pattern.exec(before);
    if (!match) {
      return null;
    }
    return {
      range: { from: $position.pos - match[0].length, to: $position.pos },
      query: match[1] ?? "",
      text: match[0],
    };
  };
}

/** Whether only whitespace comes before `from` in the whole document; an island counts as text. */
function atStart(state: EditorState, from: number): boolean {
  return state.doc.textBetween(0, from, "\n", "\ufffc").trim() === "";
}

/**
 * Whether a range is in a code block or inline code, or after a backtick that opens a code span
 * not yet closed (an odd number of them earlier in the block).
 */
function inCode(state: EditorState, range: Range): boolean {
  const $from = state.doc.resolve(range.from);
  if ($from.parent.type.spec.code) {
    return true;
  }
  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
  if (before.split("`").length % 2 === 0) {
    return true;
  }
  let code = false;
  state.doc.nodesBetween(range.from, range.to, (node) => {
    code ||= node.marks.some((mark) => mark.type.spec.code);
  });
  return code;
}
