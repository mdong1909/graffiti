import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import { ArrowSquareOutIcon, LinkSimpleIcon, SlidersHorizontalIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import type { EditMode } from "./editMode/useEditMode.ts";

/**
 * Where an action sits in its menu. The menu orders by this, never the page: the main action,
 * then ways to open it elsewhere, then ways to copy it, then everything else, then what can't be
 * undone, last and in red.
 */
export type ActionGroup = "primary" | "open" | "copy" | "other" | "destructive";

export const ACTION_GROUPS: ReadonlyArray<ActionGroup> = [
  "primary",
  "open",
  "copy",
  "other",
  "destructive",
];

/** One choice in a submenu. Choices never open submenus of their own. */
export type ActionChoice = {
  label: string;
  icon: Icon;
  /** Drawn in the icon's place at 14px, like a service's own mark in its color. */
  mark?: ReactNode | undefined;
  /** In a list of states, the one that's set now, marked with a check. */
  current?: boolean | undefined;
} & (
  | { onSelect: () => void; href?: undefined }
  /**
   * One made somewhere else, like a status only Jira can set: its page there. One on another site
   * ends in an arrow.
   */
  | { href: string }
);

interface BaseAction {
  label: string;
  /** A 14px Phosphor icon; every item has one. */
  icon: Icon;
  /**
   * The shortcut that does this: the item shows its keys and sets `aria-keyshortcuts` while it’s
   * bound. Build the item with `shortcutAction` to take its label and icon too.
   *
   * @deprecated as a list of keys, which draws whether or not the key works: pass the `Shortcut`.
   */
  shortcut?: Shortcut | ReadonlyArray<string> | undefined;
  /** Opens a form or a modal before anything happens (Rename…), so its label ends in “…”. */
  asks?: boolean | undefined;
  /** Runs it. */
  onSelect?: (() => void) | undefined;
  /** Opens this address where it says (`./links.ts`): another site in a new tab, a path in place. */
  href?: string | undefined;
  /** Opens even the app's own page in a new tab: only Open in new tab, which says so. */
  newTab?: boolean | undefined;
  /**
   * Copies this text, then runs `onSelect` (to count the copy) and closes the menu; says so if the
   * browser refuses.
   */
  copy?: string | undefined;
  /**
   * Three or more related choices under one verb (Status, Move, Copy as), shown as a submenu.
   * One or two choices are items of their own instead.
   */
  choices?: ReadonlyArray<ActionChoice> | undefined;
}

/** What a destructive action's `ConfirmModal` says. */
export interface ActionConfirmation {
  /** A short question: “Delete this post?” */
  title: string;
  /** One line on what happens. */
  body: ReactNode;
  /** The red button's verb: “Delete”. */
  action: string;
  /** What it says while it runs: “Deleting…”. */
  loadingLabel: string;
  /** Runs it once confirmed, resolving to an error message to show, or nothing once it worked. */
  onConfirm: () => Promise<PendingActionOutcome>;
}

/**
 * One thing a person can do to a surface, as data, so its right-click menu (`ContextMenu`) and
 * its ⋯ button (`ActionsButton`) draw the same list. Something that can't be undone is
 * `destructive` and must say how it's confirmed; something that can (Archive, Mark unread) isn't.
 */
export type Action =
  | (BaseAction & { group: Exclude<ActionGroup, "destructive">; confirm?: undefined })
  | (BaseAction & { group: "destructive"; confirm: ActionConfirmation });

/**
 * One surface's actions in a menu, and the label they go under when they follow an inner
 * surface's (“Pinned panel”).
 */
export interface ActionLevel {
  label?: string | undefined;
  actions: ReadonlyArray<Action>;
}

/**
 * The sections a menu draws, a separator between each: the thing itself (its main action, ways to
 * open it, and ways to copy it, in that order), then everything else, then what can't be undone.
 * Separate sections for each group put a line between almost every item of a short menu.
 */
const ACTION_SECTIONS: ReadonlyArray<ReadonlyArray<ActionGroup>> = [
  ["primary", "open", "copy"],
  ["other"],
  ["destructive"],
];

/** A level's actions in their sections, in the fixed order, leaving out empty sections. */
export function groupActions(actions: ReadonlyArray<Action>): Array<Array<Action>> {
  return ACTION_SECTIONS.flatMap((groups) => {
    const list = groups.flatMap((group) => actions.filter((action) => action.group === group));
    return list.length > 0 ? [list] : [];
  });
}

/** What a menu item made from a shortcut may set for itself. */
export interface ShortcutActionOptions {
  /** Instead of the shortcut’s `label` or `does`: “Mark read” for a toggle that’s set. */
  label?: string | undefined;
  /** Instead of the shortcut’s icon. */
  icon?: Icon | undefined;
  group?: Exclude<ActionGroup, "destructive"> | undefined;
  asks?: boolean | undefined;
  /**
   * Whether the key does this to this surface, so the item shows it (default true). False on a
   * row whose menu acts on that row while the key acts on the open one.
   */
  hint?: boolean | undefined;
}

/**
 * A menu item from a shortcut: its label, icon, keys, and `aria-keyshortcuts` come from the one
 * declaration that also binds the key and lists it in the `?` pane. `onSelect` runs it for this
 * surface. An item with no key stays a plain `Action`.
 *
 * `actions: () => [shortcutAction(ARCHIVE, () => archive(thing)), { label: "Copy link", … }]`
 */
export function shortcutAction(
  shortcut: Shortcut,
  onSelect: () => void,
  { label, icon, group = "other", asks, hint = true }: ShortcutActionOptions = {},
): Action {
  const itemIcon = icon ?? shortcut.icon;
  if (!itemIcon) {
    throw new Error(`Shortcut ${shortcut.id} has no icon for its menu item; give it one.`);
  }
  return {
    label: label ?? shortcut.label ?? shortcut.does,
    icon: itemIcon,
    group,
    asks,
    shortcut: hint ? shortcut : undefined,
    onSelect,
  };
}

/** What an item reads: its label, with “…” when it asks something before acting. */
export function actionLabel(action: Action): string {
  return action.asks || action.confirm ? `${action.label}…` : action.label;
}

/**
 * The actions with Open in new tab and Copy link for `href` leading their groups, unless they're
 * already there, so a surface that links somewhere offers both beside its other ways to open and
 * copy it. A Copy as submenu holds the link itself, and so does an action copying `href` under a
 * name of its own, so Copy link isn't added beside either.
 */
export function withLinkActions(
  actions: ReadonlyArray<Action>,
  href: string | null | undefined,
): ReadonlyArray<Action> {
  if (!href) {
    return actions;
  }
  const has = (label: string) => actions.some((action) => action.label === label);
  const added: Array<Action> = [];
  if (!has(OPEN_IN_NEW_TAB)) {
    added.push({
      label: OPEN_IN_NEW_TAB,
      icon: ArrowSquareOutIcon,
      group: "open",
      href,
      newTab: true,
    });
  }
  const copyAs = actions.some((action) => action.group === "copy" && action.choices);
  if (!has(COPY_LINK) && !copyAs && !copiesLink(actions, href)) {
    added.push({ label: COPY_LINK, icon: LinkSimpleIcon, group: "copy", copy: href });
  }
  return added.length > 0 ? [...added, ...actions] : actions;
}

/**
 * Whether one of `actions` already copies `href` under a name of its own (Copy link to section),
 * which a plain Copy link would only repeat.
 */
export function copiesLink(actions: ReadonlyArray<Action>, href: string): boolean {
  return actions.some((action) => action.copy === href);
}

const OPEN_IN_NEW_TAB = "Open in new tab";
const COPY_LINK = "Copy link";

/**
 * The right-click entry that starts an edit mode (`useEditMode`), the same in every menu that
 * offers it: "Customize homepage", "Customize sidebar".
 */
export function customizeAction(mode: EditMode, label: string): Action {
  return { label, icon: SlidersHorizontalIcon, group: "other", onSelect: () => mode.start() };
}
