import { pinnedItemKey } from "../../shared/sidebar.ts";
import type { Folder, FolderItem, PinnedItem } from "../../shared/sidebar.ts";

/**
 * Graffiti's own edits to its sidebar's folders, on top of what the shared arrangement does
 * (placing, moving, and removing entries). Each returns a new list and leaves the one it was
 * given alone.
 */

/**
 * Puts `item` and the top-level entry with `targetKey` together in `folder`, in the target's
 * place, the target first. `item` leaves wherever it was. Returns the list unchanged if the
 * target isn't a top-level tool or bookmark, or is `item` itself.
 */
export function groupItems(
  pinned: ReadonlyArray<PinnedItem>,
  item: FolderItem,
  targetKey: string,
  folder: Omit<Folder, "items">,
): ReadonlyArray<PinnedItem> {
  const itemKey = pinnedItemKey(item);
  if (itemKey === targetKey) {
    return pinned;
  }
  const without = pinned.flatMap((entry): Array<PinnedItem> => {
    if (pinnedItemKey(entry) === itemKey) {
      return [];
    }
    return entry.kind === "folder"
      ? [{ ...entry, items: entry.items.filter((inner) => pinnedItemKey(inner) !== itemKey) }]
      : [entry];
  });
  const index = without.findIndex((entry) => pinnedItemKey(entry) === targetKey);
  const target = without[index];
  if (!target || target.kind === "folder") {
    return pinned;
  }
  const next = [...without];
  next.splice(index, 1, { ...folder, items: [target, item] });
  return next;
}

/** Changes every tool and bookmark with `update`, those in folders included. */
export function mapItems(
  pinned: ReadonlyArray<PinnedItem>,
  update: (item: FolderItem) => FolderItem,
): ReadonlyArray<PinnedItem> {
  return pinned.map((item) =>
    item.kind === "folder" ? { ...item, items: item.items.map(update) } : update(item),
  );
}

/** Removes the folder with `id`, leaving what was in it where the folder was. */
export function ungroupFolder(
  pinned: ReadonlyArray<PinnedItem>,
  id: string,
): ReadonlyArray<PinnedItem> {
  return pinned.flatMap((item): Array<PinnedItem> =>
    item.kind === "folder" && item.id === id ? item.items : [item],
  );
}
