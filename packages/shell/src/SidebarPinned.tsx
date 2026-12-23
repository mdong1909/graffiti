import type { ArrangementState } from "@graffiti/client/arrange/useArrangement.ts";
import type { Arrangement, ArrangementPlace } from "@graffiti/shared/arrange/arrangement.ts";
import type { Action } from "@graffiti/ui/actions";
import { ActionsButton } from "@graffiti/ui/ActionsButton";
import { useDragMonitor, useDropTarget } from "@graffiti/ui/arrange/sortable";
import { PaneScroll } from "@graffiti/ui/PaneScroll";
import {
  ArrowDownIcon,
  ArrowSquareOutIcon,
  ArrowsDownUpIcon,
  ArrowUpIcon,
  FolderSimpleIcon,
  PencilSimpleIcon,
  PushPinSlashIcon,
  XIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { fbs } from "fbtee";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { SIDEBAR_ENTRY, SIDEBAR_LIST, SidebarEntry, SidebarEntryAction } from "./SidebarEntry.tsx";
import type { SidebarDragSource, SidebarEntryRow, SidebarRowTarget } from "./SidebarEntry.tsx";
import { SidebarFailure } from "./SidebarFailure.tsx";

import classes from "./SidebarEntries.module.css";

/** How an app draws one of its entries in a sidebar list. */
export interface SidebarEntryView {
  /** Its name, for the collapsed rail's tooltip and its buttons' labels. */
  label: string;
  /**
   * The entry itself: a `SidebarLink`, or a `NavLink` with `sidebarItemClasses.item` and
   * `draggable={false}`, so a drag picks up the row. The list makes it inert while customizing.
   */
  link: ReactNode;
  /** Where it goes and its icon, for the menu's Open, Open in new tab, and Copy link. */
  open?: { href: string; icon: Icon } | undefined;
  /** Its own right-click actions, before the moves. */
  menu?: (() => ReadonlyArray<Action>) | undefined;
  /** A pencil while customizing, for an entry with a form of its own (a bookmark, a folder). */
  edit?: { label: string; onEdit: () => void } | undefined;
  /**
   * What its × does while customizing, in place of unpinning it: removing a bookmark, or a folder
   * leaving its entries where it was. Its menu then carries its own remove action, not Unpin.
   */
  remove?: { label: string; onRemove: () => void } | undefined;
  /** False while it can't be dragged, like a folder whose name is being typed. */
  draggable?: boolean | undefined;
}

/** How long an entry has to be held over another before dropping makes a folder of them. */
const GROUP_HOLD_MS = 500;

/** Where a drop would land: a place, the end of a folder, or a new folder with an entry. */
type SidebarDrop =
  | { kind: "place"; place: ArrangementPlace<string> }
  | { kind: "into"; folder: string }
  | { kind: "group"; key: string };

/**
 * A sidebar's pinned entries, in the person's order: drawn by the app (`describe`), arranged here.
 * While customizing, each is a card with a × (and a pencil for one with a form) and a ⋯ of its
 * moves, for a keyboard and a phone, to drag between the others, into an open folder, or, held over another for a moment with `onGroup`, into a new
 * folder of the two. Recent entries (`SidebarRecent`) drop in the same way to pin them. Right-click
 * menus move entries by keyboard and mouse.
 */
export function SidebarPinned<Entry, Slot extends string, Setting, Stored>({
  arrangement,
  state,
  slot,
  expanded,
  customizing,
  label,
  add,
  empty,
  folderName,
  folderOpen,
  folderEmpty,
  onGroup,
  onRetry,
  describe,
}: {
  arrangement: Arrangement<Entry, Slot, Setting, Stored>;
  state: ArrangementState<Entry, Slot, Setting>;
  slot: Slot;
  expanded: boolean;
  customizing: boolean;
  /** What screen readers call the list: "Pinned tools and bookmarks". */
  label: string;
  /** At the end while customizing: the menu that adds an entry. */
  add?: ReactNode;
  /** While customizing an empty list: where entries come from. */
  empty?: ReactNode;
  /** A folder's name, for its Move into menu items. */
  folderName?: ((folder: Entry) => string) | undefined;
  /** Whether a folder shows its entries. */
  folderOpen?: ((folder: Entry) => boolean) | undefined;
  /** In an open, empty folder while customizing: "Drag tools or bookmarks here". */
  folderEmpty?: ReactNode;
  /** Makes a folder of the dragged entry and the top-level one it was held over. */
  onGroup?: ((dragged: Entry, target: string) => void) | undefined;
  /** Set when the account's copy couldn't be read, to read it again: the list says so instead. */
  onRetry?: (() => Promise<void>) | undefined;
  /** How to draw an entry, or `null` to leave it out here (one with a fixed place of its own). */
  describe: (entry: Entry, place: ArrangementPlace<Slot>) => SidebarEntryView | null;
}) {
  const { key } = arrangement.spec;
  const folders = arrangement.spec.folders;
  const itemsOf = (entry: Entry) => folders?.items(entry) ?? null;
  // Until the account's copy is known, show no entries rather than flashing the defaults.
  const list = state.known ? state.shown[slot] : [];
  const failed = !state.known && onRetry !== undefined;
  const folderEntries = list.filter((entry) => itemsOf(entry) !== null);
  const [drag, setDrag] = useState<SidebarDragSource | null>(null);
  const [drop, setDrop] = useState<SidebarDrop | null>(null);
  const hold = useRef<{ key: string; timer: ReturnType<typeof setTimeout> } | null>(null);

  const cancelHold = () => {
    if (hold.current) {
      clearTimeout(hold.current.timer);
      hold.current = null;
    }
  };
  useEffect(() => cancelHold, []);

  const endDrag = () => {
    cancelHold();
    setDrag(null);
    setDrop(null);
  };

  const draggingFolder = drag?.from === "pinned" && drag.folder;

  /**
   * Over a row, the drop goes before or after it by which half the pointer is in. Over the
   * middle of a folder, an entry goes into it. Held over the middle of another top-level entry
   * for a moment, it makes a folder of the two, as on a phone's home screen. Elsewhere, at the
   * end of the list.
   */
  const handleDragOver = (row?: { target: SidebarRowTarget; at: number }) => {
    if (!drag) {
      return;
    }
    if (!row) {
      cancelHold();
      setDrop({ kind: "place", place: { slot, folder: null, index: list.length } });
      return;
    }
    const { at, target } = row;
    const folder = folderEntries.find((entry) => key(entry) === target.folderKey);
    if (
      onGroup &&
      target.groupKey &&
      target.groupKey !== drag.key &&
      !draggingFolder &&
      at > 0.25 &&
      at < 0.75
    ) {
      if (drop?.kind === "group" && drop.key === target.groupKey) {
        return;
      }
      if (hold.current?.key !== target.groupKey) {
        cancelHold();
        const groupKey = target.groupKey;
        hold.current = {
          key: groupKey,
          timer: setTimeout(() => {
            hold.current = null;
            setDrop({ kind: "group", key: groupKey });
          }, GROUP_HOLD_MS),
        };
      }
    } else {
      cancelHold();
    }
    if (folder && !draggingFolder && at > 0.25 && at < 0.75) {
      setDrop({ kind: "into", folder: key(folder) });
      return;
    }
    // Below an open folder's row is the top of its contents.
    const inner = folder ? itemsOf(folder) : null;
    if (
      folder &&
      !draggingFolder &&
      at >= 0.75 &&
      folderOpen?.(folder) &&
      inner &&
      inner.length > 0
    ) {
      setDrop({ kind: "place", place: { slot, folder: key(folder), index: 0 } });
      return;
    }
    setDrop({
      kind: "place",
      place: { slot, folder: target.folder, index: at < 0.5 ? target.index : target.index + 1 },
    });
  };

  // An entry from Recent, read back through the arrangement's schema.
  const recentEntry = (source: SidebarDragSource): Entry | null => {
    if (source.from !== "recent") {
      return null;
    }
    const parsed = arrangement.spec.entry.safeParse(source.entry);
    return parsed.success ? parsed.data : null;
  };

  const pinAt = (entry: Entry, place: ArrangementPlace<Slot>) =>
    state.arrange((slots) =>
      arrangement.placeOf(slots, key(entry))
        ? arrangement.move(slots, key(entry), place)
        : arrangement.insert(slots, entry, place),
    );

  const handleDrop = () => {
    if (drag && drop) {
      const place: ArrangementPlace<Slot> | null =
        drop.kind === "place"
          ? { slot, folder: drop.place.folder, index: drop.place.index }
          : drop.kind === "into"
            ? {
                slot,
                folder: drop.folder,
                index:
                  folderEntries.flatMap((entry) =>
                    key(entry) === drop.folder ? [itemsOf(entry)?.length ?? 0] : [],
                  )[0] ?? 0,
              }
            : null;
      if (drop.kind === "group") {
        const dragged =
          recentEntry(drag) ??
          arrangement.entries(state.shown).find((entry) => key(entry) === drag.key);
        if (dragged !== undefined && dragged !== null) {
          onGroup?.(dragged, drop.key);
        }
      } else if (place && drag.from === "pinned") {
        state.arrange((slots) => arrangement.move(slots, drag.key, place));
      } else if (place) {
        const entry = recentEntry(drag);
        if (entry !== null) {
          pinAt(entry, place);
        }
      }
    }
    endDrag();
  };

  useDragMonitor({ type: SIDEBAR_ENTRY, onStart: setDrag, onDrop: handleDrop });

  // Below the rows, a drop goes at the end; leaving the list altogether drops nowhere.
  const listRef = useRef<HTMLElement>(null);
  useDropTarget({
    ref: listRef,
    data: SIDEBAR_LIST.wrap(slot),
    accepts: (source) => SIDEBAR_ENTRY.read(source.data) !== null,
    onOver: (at, _source, innermost) => {
      if (at === null) {
        cancelHold();
        setDrop(null);
      } else if (innermost) {
        handleDragOver();
      }
    },
  });

  /** Where the dragged entry is now, so no marker shows where dropping would change nothing. */
  const dragPlace = (): ArrangementPlace<Slot> | null =>
    drag?.from === "pinned" ? arrangement.placeOf(state.shown, drag.key) : null;

  /** The marker on the row at `place`, of a list `count` long. */
  const dropMarker = (
    entryKey: string,
    place: ArrangementPlace<Slot>,
    count: number,
    folderKey?: string,
  ): SidebarEntryRow["data-drop"] => {
    if (!drag || !drop) {
      return undefined;
    }
    if (drop.kind === "into") {
      return folderKey === drop.folder ? "into" : undefined;
    }
    if (drop.kind === "group") {
      return drop.key === entryKey ? "group" : undefined;
    }
    const target = drop.place;
    const from = dragPlace();
    if (
      from &&
      from.folder === target.folder &&
      (target.index === from.index || target.index === from.index + 1)
    ) {
      return undefined;
    }
    if (target.folder !== place.folder) {
      return undefined;
    }
    if (target.index === place.index) {
      return "before";
    }
    return target.index >= count && place.index === count - 1 ? "after" : undefined;
  };

  /** Whether the drop would put the dragged entry in `folderKey`, so the whole folder lights up. */
  const dropsInto = (folderKey: string): boolean => {
    if (!drag || !drop) {
      return false;
    }
    if (drop.kind === "into") {
      return drop.folder === folderKey;
    }
    if (drop.kind !== "place" || drop.place.folder !== folderKey) {
      return false;
    }
    return dragPlace()?.folder !== folderKey;
  };

  const rowFor = (
    entry: Entry,
    place: ArrangementPlace<Slot>,
    count: number,
    view: SidebarEntryView,
  ): SidebarEntryRow => {
    const entryKey = key(entry);
    const isFolder = itemsOf(entry) !== null;
    const target: SidebarRowTarget = {
      slot,
      folder: place.folder,
      index: place.index,
      folderKey: isFolder ? entryKey : undefined,
      // Only top-level entries that aren't folders can become a folder with what's dropped on them.
      groupKey: place.folder === null && !isFolder ? entryKey : undefined,
    };
    return {
      "data-drop": dropMarker(entryKey, place, count, isFolder ? entryKey : undefined),
      "data-dragging": drag?.from === "pinned" && drag.key === entryKey ? "true" : undefined,
      "data-child": place.folder !== null ? "true" : undefined,
      dragData:
        view.draggable === false
          ? undefined
          : SIDEBAR_ENTRY.wrap({ from: "pinned", key: entryKey, folder: isFolder }),
      dropTarget: target,
      onOver: (at) => handleDragOver({ target, at }),
    };
  };

  const moves = (entry: Entry, place: ArrangementPlace<Slot>, count: number, submenu: boolean) =>
    moveActions({
      submenu,
      place,
      count,
      folders:
        itemsOf(entry) === null
          ? folderEntries.flatMap((folder) =>
              key(folder) === place.folder
                ? []
                : [
                    {
                      key: key(folder),
                      name: folderName?.(folder) ?? "",
                      size: itemsOf(folder)?.length ?? 0,
                    },
                  ],
            )
          : [],
      onMove: (to) =>
        state.arrange((slots) => arrangement.move(slots, key(entry), { slot, ...to })),
    });

  const renderEntry = (entry: Entry, place: ArrangementPlace<Slot>, count: number) => {
    const view = describe(entry, place);
    if (view === null) {
      return null;
    }
    const entryKey = key(entry);
    const unpin = () => state.arrange((slots) => arrangement.remove(slots, entryKey));
    const unpinAction: Action = {
      label: "Unpin from sidebar",
      icon: PushPinSlashIcon,
      group: "other",
      onSelect: unpin,
    };
    return (
      <SidebarEntry
        key={entryKey}
        label={view.label}
        expanded={expanded}
        customizing={customizing}
        row={rowFor(entry, place, count, view)}
        link={view.link}
        open={view.open}
        actions={
          <>
            {view.edit && (
              <SidebarEntryAction label={view.edit.label} onClick={view.edit.onEdit}>
                <PencilSimpleIcon size={14} />
              </SidebarEntryAction>
            )}
            <ActionsButton
              size="sm"
              label={`Move ${view.label}`}
              actions={() => [
                ...moves(entry, place, count, false),
                view.remove
                  ? { label: "Remove", icon: XIcon, group: "other", onSelect: view.remove.onRemove }
                  : unpinAction,
              ]}
            />
            <SidebarEntryAction
              label={view.remove?.label ?? `Unpin ${view.label}`}
              onClick={view.remove?.onRemove ?? unpin}
            >
              <XIcon size={14} />
            </SidebarEntryAction>
          </>
        }
        menu={() => [
          ...(view.remove ? [] : [unpinAction]),
          ...(view.menu?.() ?? []),
          ...moves(entry, place, count, true),
        ]}
      />
    );
  };

  const renderFolder = (folder: Entry, items: ReadonlyArray<Entry>, index: number) => {
    const folderKey = key(folder);
    const place: ArrangementPlace<Slot> = { slot, folder: null, index };
    // Its entries show under it while it's open and there's room for them.
    const showContents = (expanded || customizing) && (folderOpen?.(folder) ?? true);
    return (
      <div
        key={folderKey}
        className={classes.folderGroup}
        role="group"
        aria-label={describe(folder, place)?.label}
        data-drop-target={dropsInto(folderKey) ? "true" : undefined}
      >
        {renderEntry(folder, place, list.length)}
        {showContents &&
          items.map((item, inner) =>
            renderEntry(item, { slot, folder: folderKey, index: inner }, items.length),
          )}
        {showContents && customizing && items.length === 0 && folderEmpty && (
          <p className={classes.folderEmpty}>{folderEmpty}</p>
        )}
      </div>
    );
  };

  return (
    <PaneScroll className={classes.pinnedScroll}>
      <nav
        className={classes.pinned}
        data-customizing={customizing ? "true" : undefined}
        aria-label={label}
        data-drop-target={drag ? "true" : undefined}
        ref={listRef}
      >
        {list.map((entry, index) => {
          const items = itemsOf(entry);
          return items === null
            ? renderEntry(entry, { slot, folder: null, index }, list.length)
            : renderFolder(entry, items, index);
        })}
        {failed && (
          <SidebarFailure
            name={fbs("Couldn’t load pins", "Row in the sidebar where the pinned entries go")}
            expanded={expanded}
            onRetry={onRetry}
          />
        )}
        {customizing && !failed && list.length === 0 && empty && (
          <p className={classes.emptyHint}>{empty}</p>
        )}
        {customizing && !failed && add}
      </nav>
    </PaneScroll>
  );
}

/**
 * Moving an entry: up and down where it is, and into or out of folders. In a menu of other things
 * (`submenu`), three or more ways go under one Move submenu.
 */
function moveActions({
  submenu,
  place,
  count,
  folders,
  onMove,
}: {
  submenu: boolean;
  place: { folder: string | null; index: number };
  /** How many entries share its list. */
  count: number;
  /** Folders it could go into; none for folders themselves. */
  folders: ReadonlyArray<{ key: string; name: string; size: number }>;
  onMove: (place: { folder: string | null; index: number }) => void;
}): ReadonlyArray<Action> {
  const moves: Array<{
    choice: string;
    label: string;
    icon: Icon;
    to: { folder: string | null; index: number };
  }> = [];
  if (place.index > 0) {
    moves.push({
      choice: "Up",
      label: "Move up",
      icon: ArrowUpIcon,
      to: { folder: place.folder, index: place.index - 1 },
    });
  }
  if (place.index < count - 1) {
    moves.push({
      choice: "Down",
      label: "Move down",
      icon: ArrowDownIcon,
      // The index counts the entry itself, which leaves before it lands.
      to: { folder: place.folder, index: place.index + 2 },
    });
  }
  for (const folder of folders) {
    moves.push({
      choice: `Into ${folder.name}`,
      label: `Move into ${folder.name}`,
      icon: FolderSimpleIcon,
      to: { folder: folder.key, index: folder.size },
    });
  }
  if (place.folder !== null) {
    moves.push({
      choice: "Out of folder",
      label: "Move out of folder",
      icon: ArrowSquareOutIcon,
      // Out to the end of the list, past every folder.
      to: { folder: null, index: Number.MAX_SAFE_INTEGER },
    });
  }
  if (submenu && moves.length >= 3) {
    return [
      {
        label: "Move",
        icon: ArrowsDownUpIcon,
        group: "other",
        choices: moves.map((move) => ({
          label: move.choice,
          icon: move.icon,
          onSelect: () => onMove(move.to),
        })),
      },
    ];
  }
  return moves.map((move) => ({
    label: move.label,
    icon: move.icon,
    group: "other",
    onSelect: () => onMove(move.to),
  }));
}
