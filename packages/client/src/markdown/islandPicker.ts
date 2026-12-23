/**
 * Menus that insert something as you type: `@` for people, `:` for emoji, and whatever else an
 * app adds, opened by a character or by a pattern. Each is a suggestion menu whose rows the app
 * finds and ranks, and a picked row becomes an island, a link, or plain text, followed by a space
 * to type on from. It replaces the whole word at the caret, the part after the caret too.
 */
import { InputRule } from "@tiptap/core";
import type { JSONContent, Range } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { ReactNode } from "react";

import { suggestionMenu } from "./editorSuggestions.ts";

/** One row of an island picker, and what it becomes: an island, a link, or plain text. */
export interface PickerItem {
  key: string;
  /** The name shown, and the island's or link's label written into the Markdown. */
  label: string;
  /** The name shown in place of `label`, when what's written differs from what reads well. */
  title?: string | undefined;
  /** Drawn in code type at the row's end, like the shortcode that types it (`:grapes:`). */
  code?: string | undefined;
  /** A second line, like a person's title and team, one fact per entry. */
  subtitle?: string | ReadonlyArray<string> | undefined;
  /** Its mark in the menu, as the app's search results draw it. */
  icon: ReactNode;
  /** The heading over each run of rows that share it ("Recent", "Your team"), as `SuggestionMenu` draws it. */
  group?: string | undefined;
  /** The island's attributes besides its label. */
  attrs?: Readonly<Record<string, string>> | undefined;
  /** The island it becomes, when a picker offers more than one kind; the picker's otherwise. */
  island?: string | undefined;
  /** Inserted as a link to this, labeled `label`, in place of an island, for kinds that have none. */
  link?: string | undefined;
  /**
   * Inserted as this plain text in place of an island or link, for what's read as text: a
   * command (`/review`), a skill (`$pr_review`), a file path.
   */
  text?: string | undefined;
}

/** A picker's items now, and a promise of the full list once the rest arrive. */
export interface PickerResults {
  items: ReadonlyArray<PickerItem>;
  more: Promise<ReadonlyArray<PickerItem>>;
}

export interface IslandPicker {
  /** The character that opens it, typed at the start of a word. Not needed with `pattern`. */
  char?: string | undefined;
  /**
   * What opens it in place of `char`, for triggers longer than a character (`RM-`): matched
   * against the text before the caret, so it ends in `$`, and says itself what may come before
   * (a lookbehind). Its first group is the query `search` gets.
   */
  pattern?: RegExp | undefined;
  /**
   * `"start"` opens it only at the start of the message, after nothing but whitespace in the
   * whole document, for a command line's `/`. Anywhere a word starts by default.
   */
  at?: "start" | undefined;
  /** What the menu lists, for screen readers ("Emoji"). */
  label: string;
  /**
   * The island a picked item becomes, unless the item names its own (`PickerItem.island`) or is
   * a link or text. Without either, the item's label goes in as text.
   */
  island?: string | undefined;
  /**
   * Items for a query, ranked as the app's search ranks them: a list, a promise of one, or
   * `{ items, more }` to show `items` at once and add `more`'s when they land. Rows already shown
   * keep their places, so put what's known at once first.
   */
  search: (
    query: string,
  ) => ReadonlyArray<PickerItem> | Promise<ReadonlyArray<PickerItem>> | PickerResults;
  /** Shown until `minQueryLength` characters are typed. */
  prompt: string;
  /** Shown when nothing matches. */
  empty: string;
  /** How much to type before searching; 1 by default. */
  minQueryLength?: number | undefined;
  /** Whether a query is enough to search, when length alone can't say (`RM-` before a number). */
  ready?: ((query: string) => boolean) | undefined;
  /** How much to type before the menu opens at all; 0 by default. */
  showAfter?: number | undefined;
  /** How long typing pauses before searching, for items fetched from a server. */
  debounce?: number | undefined;
  /** Called with the item once it's inserted, to count uses. */
  onPick?: ((item: PickerItem) => void) | undefined;
  /**
   * The item a word closed with the picker's `char` names (`fire` for a typed `:fire:`), put in
   * its place as the closing character is typed, or null to leave the word as typed. Only with
   * `char`, and only for what's known at once: it can't wait on a search.
   */
  complete?: ((name: string) => PickerItem | null) | undefined;
  /** A link under the list to help on what it finds. */
  help?: MenuHelp | undefined;
}

/**
 * A link at the foot of a suggestion menu. With `open`, choosing it calls that, for help that
 * opens over the page; without, `href` opens in a new tab. Either way the draft stays.
 */
export interface MenuHelp {
  label: string;
  href: string;
  open?: (() => void) | undefined;
}

/** An island picker's suggestion menu, named `name` (each menu needs its own). */
export function islandMenu(name: string, picker: IslandPicker) {
  const menu = suggestionMenu<PickerItem>({
    name,
    char: picker.char,
    pattern: picker.pattern,
    at: picker.at,
    debounce: picker.debounce,
    showAfter: picker.showAfter,
    key: (item) => item.key,
    items: (query) => {
      if (!pickerReady(picker, query)) {
        return [];
      }
      const result = picker.search(query.trim());
      if ("more" in result) {
        return { items: [...result.items], more: result.more.then((more) => [...more]) };
      }
      return Promise.resolve(result).then((items) => [...items]);
    },
    pick: (editor, range, item) => {
      editor
        .chain()
        .focus()
        .insertContentAt(wholeWord(editor.state.doc, range), [
          pickedContent(picker, item),
          { type: "text", text: " " },
        ])
        .run();
      picker.onPick?.(item);
    },
  });
  const { complete, char } = picker;
  if (!complete || !char) {
    return menu;
  }
  return {
    ...menu,
    extension: menu.extension.extend({
      addInputRules: () => [closingRule(picker, char, complete)],
    }),
  };
}

/** Puts the item a word closed with `char` names in its place, as the closing `char` is typed. */
function closingRule(
  picker: IslandPicker,
  char: string,
  complete: (name: string) => PickerItem | null,
): InputRule {
  const c = char.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
  return new InputRule({
    find: new RegExp(String.raw`(?<![\w${c}])${c}([^\s${c}]+)${c}$`),
    handler: ({ range, match, commands }) => {
      const item = match[1] ? complete(match[1]) : null;
      if (!item) {
        return null;
      }
      commands.insertContentAt(range, pickedContent(picker, item));
      picker.onPick?.(item);
      return undefined;
    },
  });
}

/** What a picked item becomes in the document: plain text, a link, or an island. */
function pickedContent(picker: IslandPicker, item: PickerItem): JSONContent {
  if (item.text !== undefined) {
    return { type: "text", text: item.text };
  }
  if (item.link) {
    return {
      type: "text",
      text: item.label,
      marks: [{ type: "link", attrs: { href: item.link } }],
    };
  }
  const island = item.island ?? picker.island;
  return island
    ? { type: island, attrs: { ...item.attrs, label: item.label } }
    : { type: "text", text: item.label };
}

/**
 * The trigger and query before the caret, and the rest of the word after it, so picking with
 * the caret inside a word (`@ad|am`) replaces all of it rather than leaving `am` behind.
 */
export function wholeWord(doc: ProseMirrorNode, range: Range): Range {
  const $to = doc.resolve(range.to);
  const after = $to.parent.textBetween(
    $to.parentOffset,
    $to.parent.content.size,
    undefined,
    "\ufffc",
  );
  return { from: range.from, to: range.to + (/^\S*/.exec(after)?.[0].length ?? 0) };
}

/** Whether a picker has enough of a query to have searched, for its empty and loading text. */
export function pickerReady(picker: IslandPicker, query: string): boolean {
  const text = query.trim();
  return text.length >= (picker.minQueryLength ?? 1) && (picker.ready?.(text) ?? true);
}
