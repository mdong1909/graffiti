import { matchPage } from "@void/react";
import type { MouseEvent } from "react";

/** The part of a browser history entry that says which page it is. */
type HistoryPage = Pick<NavigationHistoryEntry, "key" | "url">;

/**
 * The entry to go back to for a tool's home: the nearest one before `current` that is its home,
 * whatever its filters, as long as every page since has been one of the tool's. `null` when the
 * page was opened from somewhere else, where going back would skip pages the person came through.
 */
export function homeEntry<Entry extends HistoryPage>(
  entries: ReadonlyArray<Entry>,
  current: number,
  home: string,
  inTool: (path: string) => boolean,
): Entry | null {
  for (const entry of entries.slice(0, Math.max(current, 0)).toReversed()) {
    const path = entry.url === null ? null : new URL(entry.url).pathname;
    if (path === home) {
      return entry;
    }
    if (path === null || !inTool(path)) {
      return null;
    }
  }
  return null;
}

/**
 * Goes back in history to a tool's home, so it's as it was left: its filters, how far it was
 * scrolled, and the browser's own Back past it. Otherwise it leaves the click to the link, as it does
 * a click meant for a new tab, and in a browser without the Navigation API.
 */
export function goBackTo(home: string, event: MouseEvent): void {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return;
  }
  // Not in every browser an app supports, whatever the types say.
  const navigation: Navigation | undefined = window.navigation;
  const entry =
    navigation &&
    homeEntry(navigation.entries(), navigation.currentEntry?.index ?? 0, home, (path) =>
      isToolPage(home, path),
    );
  if (entry) {
    event.preventDefault();
    navigation.traverseTo(entry.key);
  }
}

/** Whether a page is one of the tool's, following rewrites like `/~username` to its page file. */
function isToolPage(home: string, path: string): boolean {
  const pattern = matchPage(path)?.pattern ?? path;
  return pattern === home || pattern.startsWith(`${home}/`);
}
